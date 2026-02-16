require('dotenv').config();
const { Client, GatewayIntentBits, Events, Collection, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const cron = require('node-cron');
const { parse, addDays, isPast, isToday, differenceInDays, addHours, formatDistanceToNow } = require('date-fns');
const Database = require('./database');
const WhatsAppIntegration = require('./whatsapp');
const { 
  createTaskEmbed, 
  createTaskListEmbed, 
  createDashboardEmbed, 
  createAlertEmbed,
  createCommentsEmbed,
  createActivityEmbed,
  createStatsEmbed,
  createLeaderboardEmbed,
  createTimeReportEmbed,
  createUserTimeReportEmbed,
  createTemplatesEmbed,
  createDependenciesEmbed,
  // Meeting embeds
  createMeetingEmbed,
  createMeetingListEmbed,
  createCalendarEmbed,
  createMeetingReminderEmbed,
  createMeetingNotesEmbed,
  // Utility embeds
  createSuccessEmbed,
  createErrorEmbed,
  createInfoEmbed,
  createWarningEmbed,
  // Interactive flow embeds
  createTaskCreatedEmbed,
  createTaskCompletedEmbed,
  // Notification embeds
  createAssignmentNotificationEmbed,
  createDeadlineReminderEmbed,
  createDeadlineServerReminderEmbed,
  createMeetingInvitationEmbed
} = require('./embeds');
const commands = require('./commands');
const {
  showTaskCreateModal,
  handleTaskModalSubmit,
  handleUrgencySelect,
  handleAssignSelect,
  showMeetingCreateModal,
  handleMeetingModalSubmit,
  handleMeetingParticipantSelect,
  showAvailabilityModal,
  handleAvailabilityDaySelect,
  handleAvailabilityTimeInput
} = require('./interactions');
const { parseDeadline, parseMeetingTime } = require('./utils');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
  ]
});

const db = new Database();
const whatsapp = new WhatsAppIntegration();
client.commands = new Collection();

// Store commands for execution
commands.forEach(cmd => {
  client.commands.set(cmd.name, cmd);
});

// XP rewards by urgency
const XP_REWARDS = {
  low: 10,
  medium: 20,
  high: 35,
  critical: 50
};

// parseDeadline imported from ./utils

// DM assigned users when a task is assigned to them
async function notifyAssignees(task, assignedByUserId) {
  if (!task.assigned_to) return;
  const assigneeIds = task.assigned_to.split(',').map(id => id.trim()).filter(Boolean);
  for (const assigneeId of assigneeIds) {
    try {
      const user = await client.users.fetch(assigneeId);
      if (!user) continue;
      const embed = createAssignmentNotificationEmbed(task, assignedByUserId);
      await user.send({ embeds: [embed] });
      console.log(`📨 Notified ${user.tag} about task #${task.id} assignment`);
    } catch (error) {
      console.error(`Failed to DM assignee ${assigneeId} for task #${task.id}:`, error.message);
    }
  }
}

// Notify meeting participants with RSVP buttons
async function notifyMeetingParticipants(meeting, participantIds, organizerId, client) {
  for (const participantId of participantIds) {
    try {
      const user = await client.users.fetch(participantId);
      if (!user) continue;
      
      const embed = createMeetingInvitationEmbed(meeting, organizerId);
      
      const rsvpButtons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`meeting_rsvp_accept_${meeting.id}`)
          .setLabel('Accept')
          .setEmoji('✅')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`meeting_rsvp_decline_${meeting.id}`)
          .setLabel('Decline')
          .setEmoji('❌')
          .setStyle(ButtonStyle.Danger)
      );
      
      await user.send({ 
        embeds: [embed],
        components: [rsvpButtons]
      });
      
      console.log(`📨 Notified ${user.tag} about meeting #${meeting.id}`);
    } catch (error) {
      console.error(`Failed to DM participant ${participantId} for meeting #${meeting.id}:`, error.message);
    }
  }
}

// Command Handlers
const commandHandlers = {
  // ==================== EXISTING TASK COMMANDS ====================
  
  async task(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'create': {
        const title = interaction.options.getString('title');
        
        // If no title provided, launch the interactive wizard
        if (!title) {
          return showTaskCreateModal(interaction);
        }
        
        // Classic mode: create task from slash command options
        const description = interaction.options.getString('description');
        const urgency = interaction.options.getString('urgency') || 'medium';
        const assignedTo = interaction.options.getUser('assign');
        const deadlineInput = interaction.options.getString('deadline');
        const estimatedHours = interaction.options.getInteger('estimated_hours');
        
        const deadline = parseDeadline(deadlineInput);
        
        const taskId = await db.createTask({
          guild_id: interaction.guildId,
          channel_id: interaction.channelId,
          created_by: interaction.user.id,
          assigned_to: assignedTo?.id || null,
          title,
          description,
          urgency,
          deadline,
          estimated_hours: estimatedHours
        });
        
        await db.logActivity(taskId, interaction.user.id, 'created', `Task created with ${urgency} priority`);
        await db.addUserXP(interaction.user.id, interaction.guildId, 5);
        
        const task = await db.getTask(taskId);
        const embed = await createTaskEmbed(task, db);
        const createdEmbed = createTaskCreatedEmbed(task, 5, null);
        
        // DM the assignee
        await notifyAssignees(task, interaction.user.id);
        
        await interaction.reply({ 
          embeds: [createdEmbed, embed] 
        });
        break;
      }
      
      case 'view': {
        const id = interaction.options.getInteger('id');
        const task = await db.getTask(id);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Task Not Found', `No task with ID #${id} exists in this server.`)],
            ephemeral: true 
          });
        }
        
        const embed = await createTaskEmbed(task, db);
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'list': {
        const filter = interaction.options.getString('filter');
        const urgency = interaction.options.getString('urgency');
        
        const filters = { guild_id: interaction.guildId };
        
        if (filter === 'mine') {
          filters.assigned_to = interaction.user.id;
          filters.status = 'pending';
        } else if (filter === 'blocked') {
          // Get all pending tasks and filter blocked ones
          filters.status = 'pending';
        } else if (filter) {
          filters.status = filter;
        }
        
        if (urgency) {
          filters.urgency = urgency;
        }
        
        let tasks = await db.getTasks(filters);
        
        // Filter blocked tasks if requested
        if (filter === 'blocked') {
          const blockedTasks = [];
          for (const task of tasks) {
            const isBlocked = await db.checkTaskBlocked(task.id);
            if (isBlocked) blockedTasks.push(task);
          }
          tasks = blockedTasks;
        }
        
        const title = filter === 'mine' ? '📋 My Tasks' : 
                      filter === 'blocked' ? '⛔ Blocked Tasks' :
                      '📋 All Tasks';
        
        const embed = createTaskListEmbed(tasks, title);
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'update': {
        const id = interaction.options.getInteger('id');
        const task = await db.getTask(id);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Task Not Found', `No task with ID #${id} exists in this server.`)],
            ephemeral: true 
          });
        }
        
        const updates = {};
        const changes = [];
        
        if (interaction.options.getString('title')) {
          updates.title = interaction.options.getString('title');
          changes.push('title');
        }
        if (interaction.options.getString('description')) {
          updates.description = interaction.options.getString('description');
          changes.push('description');
        }
        if (interaction.options.getString('status')) {
          updates.status = interaction.options.getString('status');
          changes.push('status');
        }
        if (interaction.options.getUser('assign')) {
          updates.assigned_to = interaction.options.getUser('assign').id;
          changes.push('assignment');
        }
        
        await db.updateTask(id, updates);
        await db.logActivity(id, interaction.user.id, 'updated', `Changed: ${changes.join(', ')}`);
        
        const updatedTask = await db.getTask(id);
        const embed = await createTaskEmbed(updatedTask, db);
        
        // DM the new assignee if assignment changed
        if (updates.assigned_to && updates.assigned_to !== task.assigned_to) {
          await notifyAssignees(updatedTask, interaction.user.id);
        }
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Task Updated', `Updated **${changes.join(', ')}** on task #${id}.`), embed] 
        });
        break;
      }
      
      case 'complete': {
        const id = interaction.options.getInteger('id');
        const task = await db.getTask(id);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Task Not Found', `No task with ID #${id} exists in this server.`)],
            ephemeral: true 
          });
        }
        
        // Check if task is blocked
        const isBlocked = await db.checkTaskBlocked(id);
        if (isBlocked) {
          const deps = await db.getTaskDependencies(id);
          const incomplete = deps.filter(d => d.status !== 'completed');
          return interaction.reply({ 
            embeds: [createErrorEmbed('Task Blocked', `Cannot complete! This task is blocked by: ${incomplete.map(d => `**#${d.id}** ${d.title}`).join(', ')}`)],
            ephemeral: true 
          });
        }
        
        await db.completeTask(id);
        await db.logActivity(id, interaction.user.id, 'completed', 'Task marked as complete');
        
        // Award XP
        const xpGained = XP_REWARDS[task.urgency] || 10;
        await db.addUserXP(interaction.user.id, interaction.guildId, xpGained);
        await db.updateTaskCompletionStats(interaction.user.id, interaction.guildId);
        
        // Check for level up
        const levelUp = await db.checkLevelUp(interaction.user.id, interaction.guildId);
        
        // Notify unblocked tasks
        const blockedTasks = await db.getBlockedTasks(id);
        for (const blockedTask of blockedTasks) {
          if (blockedTask.assigned_to) {
            const ids = blockedTask.assigned_to.split(',').map(i => i.trim()).filter(Boolean);
            for (const uid of ids) {
              await sendAlertToUser(blockedTask, 'unblocked', uid);
            }
          }
        }
        
        const completedTask = await db.getTask(id);
        const completedEmbed = createTaskCompletedEmbed(completedTask, xpGained, levelUp);
        
        await interaction.reply({ 
          embeds: [completedEmbed] 
        });
        break;
      }
      
      case 'delete': {
        const id = interaction.options.getInteger('id');
        const task = await db.getTask(id);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Task Not Found', `No task with ID #${id} exists in this server.`)],
            ephemeral: true 
          });
        }
        
        const taskTitle = task.title;
        await db.deleteTask(id);
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Task Deleted', `Task **#${id}** — "${taskTitle}" has been deleted.`)],
          ephemeral: true 
        });
        break;
      }
    }
  },

  // ==================== CHECKLIST COMMANDS ====================

  async checklist(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'add': {
        const taskId = interaction.options.getInteger('task_id');
        const item = interaction.options.getString('item');
        
        const task = await db.getTask(taskId);
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Task Not Found', `No task with ID #${taskId} exists in this server.`)],
            ephemeral: true 
          });
        }
        
        await db.addChecklistItem(taskId, item);
        await db.logActivity(taskId, interaction.user.id, 'checklist_added', item);
        
        const updatedTask = await db.getTask(taskId);
        const embed = await createTaskEmbed(updatedTask, db);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Checklist Item Added', `Added "**${item}**" to task #${taskId}.`), embed] 
        });
        break;
      }
      
      case 'toggle': {
        const itemId = interaction.options.getInteger('item_id');
        await db.toggleChecklistItem(itemId);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Checklist Updated', `Checklist item #${itemId} toggled.`)],
          ephemeral: true 
        });
        break;
      }
      
      case 'remove': {
        const itemId = interaction.options.getInteger('item_id');
        await db.deleteChecklistItem(itemId);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Checklist Item Removed', `Item #${itemId} has been removed.`)],
          ephemeral: true 
        });
        break;
      }
    }
  },

  // ==================== ALERT COMMANDS ====================

  async alerts(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'set': {
        const hours = interaction.options.getInteger('hours');
        
        await db.setUserSettings(interaction.user.id, interaction.guildId, {
          urgent_alert_hours: hours,
          alerts_enabled: 1
        });
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Alerts Configured', `You'll be reminded of urgent tasks every **${hours} hours**.`)],
          ephemeral: true 
        });
        break;
      }
      
      case 'disable': {
        await db.setUserSettings(interaction.user.id, interaction.guildId, {
          urgent_alert_hours: 4,
          alerts_enabled: 0
        });
        
        await interaction.reply({ 
          embeds: [createInfoEmbed('Alerts Disabled', "You won't receive task reminders anymore.\nUse `/alerts set` to re-enable them.")],
          ephemeral: true 
        });
        break;
      }
      
      case 'status': {
        const settings = await db.getUserSettings(interaction.user.id);
        
        if (!settings) {
          return interaction.reply({ 
            embeds: [createInfoEmbed('Alert Settings', 'Using defaults: Alerts every **4 hours** for urgent tasks.')],
            ephemeral: true 
          });
        }
        
        const statusEmbed = settings.alerts_enabled 
          ? createSuccessEmbed('Alerts Enabled', `Reminders every **${settings.urgent_alert_hours} hours** for urgent tasks.`)
          : createInfoEmbed('Alerts Disabled', "You're not receiving task reminders.\nUse `/alerts set` to enable.");
        
        await interaction.reply({ 
          embeds: [statusEmbed],
          ephemeral: true 
        });
        break;
      }
    }
  },

  // ==================== WHATSAPP COMMANDS ====================

  async whatsapp(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'set': {
        const groupId = interaction.options.getString('group_id');
        
        await db.setGuildWhatsAppGroup(interaction.guildId, groupId);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('WhatsApp Configured', `Meeting reminders will be sent to:\n\`${groupId}\`\n\nMake sure the bot has access to this WhatsApp group.`)],
          ephemeral: true 
        });
        break;
      }
      
      case 'disable': {
        await db.disableGuildWhatsApp(interaction.guildId);
        await interaction.reply({ 
          embeds: [createInfoEmbed('WhatsApp Disabled', 'WhatsApp reminders have been disabled for this server.')],
          ephemeral: true 
        });
        break;
      }
      
      case 'status': {
        const settings = await db.getGuildSettings(interaction.guildId);
        
        if (!settings || !settings.whatsapp_enabled) {
          return interaction.reply({ 
            embeds: [createInfoEmbed('WhatsApp Not Configured', 'WhatsApp integration is not set up.\n\nUse `/whatsapp set` to configure.')],
            ephemeral: true 
          });
        }
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('WhatsApp Active', `**Group ID:** \`${settings.whatsapp_group_id}\`\n**Status:** Meeting reminders enabled`)],
          ephemeral: true 
        });
        break;
      }
    }
  },

  // ==================== DASHBOARD ====================

  async dashboard(interaction) {
    const tasks = await db.getTasks({ guild_id: interaction.guildId });
    
    const stats = {
      total: tasks.length,
      completed: tasks.filter(t => t.status === 'completed').length,
      urgent: tasks.filter(t => ['high', 'critical'].includes(t.urgency) && t.status !== 'completed').length,
      overdue: tasks.filter(t => t.deadline && isPast(new Date(t.deadline)) && t.status !== 'completed').length
    };
    
    const embed = createDashboardEmbed(stats);
    await interaction.reply({ embeds: [embed] });
  },

  // ==================== MY TASKS ====================

  async mytasks(interaction) {
    const tasks = await db.getTasks({ 
      guild_id: interaction.guildId,
      assigned_to: interaction.user.id,
      status: 'pending'
    });
    
    const embed = createTaskListEmbed(tasks, '📋 My Assigned Tasks');
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },

  // ==================== DEPENDENCY COMMANDS ====================

  async dependency(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'add': {
        const taskId = interaction.options.getInteger('task_id');
        const dependsOnId = interaction.options.getInteger('depends_on');
        
        if (taskId === dependsOnId) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Invalid Dependency', 'A task cannot depend on itself!')],
            ephemeral: true 
          });
        }
        
        const task = await db.getTask(taskId);
        const dependsOnTask = await db.getTask(dependsOnId);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Task #${taskId} not found.`)], ephemeral: true });
        }
        if (!dependsOnTask || dependsOnTask.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Dependency task #${dependsOnId} not found.`)], ephemeral: true });
        }
        
        await db.addTaskDependency(taskId, dependsOnId);
        await db.logActivity(taskId, interaction.user.id, 'dependency_added', `Now depends on #${dependsOnId}`);
        
        const embed = await createTaskEmbed(task, db);
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Dependency Added', `Task **#${taskId}** now depends on **#${dependsOnId}** — "${dependsOnTask.title}"`), embed] 
        });
        break;
      }
      
      case 'remove': {
        const taskId = interaction.options.getInteger('task_id');
        const dependsOnId = interaction.options.getInteger('depends_on');
        
        await db.removeTaskDependency(taskId, dependsOnId);
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Dependency Removed', `Task **#${taskId}** no longer depends on **#${dependsOnId}**.`)],
          ephemeral: true 
        });
        break;
      }
      
      case 'view': {
        const taskId = interaction.options.getInteger('task_id');
        const task = await db.getTask(taskId);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Task #${taskId} not found.`)], ephemeral: true });
        }
        
        const dependencies = await db.getTaskDependencies(taskId);
        const blockedTasks = await db.getBlockedTasks(taskId);
        
        const embed = createDependenciesEmbed(task, dependencies, blockedTasks);
        await interaction.reply({ embeds: [embed] });
        break;
      }
    }
  },

  // ==================== COMMENT COMMANDS ====================

  async comment(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'add': {
        const taskId = interaction.options.getInteger('task_id');
        const content = interaction.options.getString('content');
        
        const task = await db.getTask(taskId);
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Task #${taskId} not found.`)], ephemeral: true });
        }
        
        await db.addTaskComment(taskId, interaction.user.id, content);
        await db.logActivity(taskId, interaction.user.id, 'commented', content.slice(0, 50));
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Comment Added', `Your comment on **"${task.title}"** (task #${taskId}) has been saved.`)],
          ephemeral: true 
        });
        break;
      }
      
      case 'list': {
        const taskId = interaction.options.getInteger('task_id');
        const task = await db.getTask(taskId);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Task #${taskId} not found.`)], ephemeral: true });
        }
        
        const comments = await db.getTaskComments(taskId);
        const embed = createCommentsEmbed(task, comments);
        
        await interaction.reply({ embeds: [embed] });
        break;
      }
    }
  },

  // ==================== ACTIVITY COMMANDS ====================

  async activity(interaction) {
    const taskId = interaction.options.getInteger('task_id');
    const task = await db.getTask(taskId);
    
    if (!task || task.guild_id !== interaction.guildId) {
      return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Task #${taskId} not found.`)], ephemeral: true });
    }
    
    const activities = await db.getActivityLog(taskId);
    const embed = createActivityEmbed(task, activities);
    
    await interaction.reply({ embeds: [embed] });
  },

  // ==================== STATS COMMANDS ====================

  async stats(interaction) {
    const targetUser = interaction.options.getUser('user') || interaction.user;
    
    let stats = await db.getUserStats(targetUser.id, interaction.guildId);
    
    if (!stats) {
      // Create default stats
      await db.addUserXP(targetUser.id, interaction.guildId, 0);
      stats = {
        xp: 0,
        level: 1,
        tasks_completed: 0,
        current_streak: 0,
        longest_streak: 0,
        total_time_tracked: 0
      };
    }
    
    const embed = createStatsEmbed(stats, targetUser);
    await interaction.reply({ embeds: [embed] });
  },

  // ==================== LEADERBOARD COMMANDS ====================

  async leaderboard(interaction) {
    const type = interaction.options.getString('type') || 'xp';
    
    const entries = await db.getLeaderboard(interaction.guildId, 10);
    const embed = createLeaderboardEmbed(entries, type, interaction.guild);
    
    await interaction.reply({ embeds: [embed] });
  },

  // ==================== TIME TRACKING COMMANDS ====================

  async timetrack(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'start': {
        const taskId = interaction.options.getInteger('task_id');
        
        const task = await db.getTask(taskId);
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Task #${taskId} not found.`)], ephemeral: true });
        }
        
        // Check if already tracking
        const existing = await db.getRunningTimeEntry(interaction.user.id);
        if (existing) {
          const runningTask = await db.getTask(existing.task_id);
          return interaction.reply({ 
            embeds: [createWarningEmbed('Already Tracking', `You're already tracking time on **"${runningTask.title}"** (started ${formatDistanceToNow(new Date(existing.started_at))} ago).\n\nStop it first with \`/timetrack stop\`.`)],
            ephemeral: true 
          });
        }
        
        await db.startTimeTracking(taskId, interaction.user.id);
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Timer Started', `Now tracking time on **"${task.title}"**\n\nUse \`/timetrack stop\` when you're done.`)]
        });
        break;
      }
      
      case 'stop': {
        const runningEntry = await db.getRunningTimeEntry(interaction.user.id);
        
        if (!runningEntry) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('No Active Timer', "You're not tracking time on any task.\nUse `/timetrack start` to begin.")],
            ephemeral: true 
          });
        }
        
        await db.stopTimeTracking(runningEntry.id);
        const task = await db.getTask(runningEntry.task_id);
        const duration = Math.round((Date.now() - new Date(runningEntry.started_at).getTime()) / 1000);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Timer Stopped', `Worked on **"${task.title}"** for **${Math.round(duration / 60)} minutes**.`)]
        });
        break;
      }
      
      case 'status': {
        const runningEntry = await db.getRunningTimeEntry(interaction.user.id);
        
        if (!runningEntry) {
          return interaction.reply({ 
            embeds: [createInfoEmbed('No Active Timer', "You're not tracking time.\nUse `/timetrack start` to begin.")],
            ephemeral: true 
          });
        }
        
        const task = await db.getTask(runningEntry.task_id);
        const duration = Math.round((Date.now() - new Date(runningEntry.started_at).getTime()) / 1000);
        
        await interaction.reply({ 
          embeds: [createInfoEmbed('Timer Running', `**Task:** ${task.title}\n**Duration:** ${Math.round(duration / 60)} minutes\n\nUse \`/timetrack stop\` to finish.`)],
          ephemeral: true 
        });
        break;
      }
      
      case 'report': {
        const taskId = interaction.options.getInteger('task_id');
        const task = await db.getTask(taskId);
        
        if (!task || task.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Task Not Found', `Task #${taskId} not found.`)], ephemeral: true });
        }
        
        const entries = await db.getTaskTimeEntries(taskId);
        const totalTime = await db.getTotalTimeTracked(taskId);
        
        const embed = createTimeReportEmbed(task, entries, totalTime);
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'myreport': {
        const days = parseInt(interaction.options.getString('period') || '7');
        const entries = await db.getUserTimeEntries(interaction.user.id, days);
        
        const embed = createUserTimeReportEmbed(interaction.user, entries, days);
        await interaction.reply({ embeds: [embed] });
        break;
      }
    }
  },

  // ==================== TEMPLATE COMMANDS ====================

  async template(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'create': {
        const name = interaction.options.getString('name');
        const title = interaction.options.getString('title');
        const description = interaction.options.getString('description');
        const urgency = interaction.options.getString('urgency') || 'medium';
        const checklistStr = interaction.options.getString('checklist');
        
        const checklistItems = checklistStr 
          ? checklistStr.split(',').map(s => s.trim()).filter(s => s)
          : [];
        
        await db.createTemplate({
          guild_id: interaction.guildId,
          created_by: interaction.user.id,
          name,
          title_template: title,
          description_template: description,
          urgency,
          checklist_items: checklistItems
        });

        const templates = await db.getTemplates(interaction.guildId);
        const newTemplate = templates[templates.length - 1];
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Template Created', `Template **"${name}"** is ready to use!\n\nUse \`/template use template_id:${newTemplate?.id || 'ID'}\` to create tasks from it.`)]
        });
        break;
      }
      
      case 'list': {
        const templates = await db.getTemplates(interaction.guildId);
        const embed = createTemplatesEmbed(templates);
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'use': {
        const templateId = interaction.options.getInteger('template_id');
        const overrideTitle = interaction.options.getString('title');
        const assignTo = interaction.options.getUser('assign');
        
        const template = await db.getTemplate(templateId);
        
        if (!template || template.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Template Not Found', `Template #${templateId} not found.`)], ephemeral: true });
        }
        
        const taskId = await db.createTask({
          guild_id: interaction.guildId,
          channel_id: interaction.channelId,
          created_by: interaction.user.id,
          assigned_to: assignTo?.id || null,
          title: overrideTitle || template.title_template,
          description: template.description_template,
          urgency: template.urgency,
          deadline: null,
          estimated_hours: template.estimated_hours
        });
        
        // Add checklist items from template
        if (template.checklist_items) {
          for (const item of template.checklist_items) {
            await db.addChecklistItem(taskId, item);
          }
        }
        
        const task = await db.getTask(taskId);
        const embed = await createTaskEmbed(task, db);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Task Created from Template', `Created from template **"${template.name}"**`), embed] 
        });
        break;
      }
      
      case 'delete': {
        const templateId = interaction.options.getInteger('template_id');
        
        const template = await db.getTemplate(templateId);
        if (!template || template.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Template Not Found', `Template #${templateId} not found.`)], ephemeral: true });
        }
        
        const templateName = template.name;
        await db.deleteTemplate(templateId);
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Template Deleted', `Template **"${templateName}"** has been removed.`)],
          ephemeral: true 
        });
        break;
      }
    }
  },

  // ==================== MEETING COMMANDS ====================

  async meeting(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'create': {
        const title = interaction.options.getString('title');
        
        // If no title provided, launch the interactive wizard
        if (!title) {
          return showMeetingCreateModal(interaction);
        }
        
        // Classic mode: create meeting from slash command options
        const timeInput = interaction.options.getString('time');
        const duration = interaction.options.getString('duration');
        const description = interaction.options.getString('description');
        const agenda = interaction.options.getString('agenda');
        const location = interaction.options.getString('location');
        const url = interaction.options.getString('url');
        const recurring = interaction.options.getString('recurring');
        
        const timeData = parseMeetingTime(timeInput, duration);
        
        if (!timeData) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Invalid Time Format', 'Could not parse meeting time.\n\nTry: `tomorrow 2pm`, `Dec 25 14:30`, or `2026-03-01 14:30`')],
            ephemeral: true 
          });
        }
        
        const meetingId = await db.createMeeting({
          guild_id: interaction.guildId,
          channel_id: interaction.channelId,
          created_by: interaction.user.id,
          title,
          description,
          agenda,
          start_time: timeData.start_time,
          end_time: timeData.end_time,
          location,
          meeting_url: url,
          recurring_type: recurring || 'none'
        });
        
        // Add creator as participant
        await db.addMeetingParticipant(meetingId, interaction.user.id, true);
        await db.setRSVP(meetingId, interaction.user.id, 'accepted');
        
        const meeting = await db.getMeeting(meetingId);
        const embed = await createMeetingEmbed(meeting, db);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Meeting Scheduled', `Meeting **#${meetingId}** has been created.`), embed] 
        });
        break;
      }
      
      case 'view': {
        const id = interaction.options.getInteger('id');
        const meeting = await db.getMeeting(id);
        
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ 
            embeds: [createErrorEmbed('Meeting Not Found', `No meeting with ID #${id} exists in this server.`)],
            ephemeral: true 
          });
        }
        
        const embed = await createMeetingEmbed(meeting, db);
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'list': {
        const filter = interaction.options.getString('filter') || 'upcoming';
        
        const now = new Date().toISOString();
        const today = new Date().toISOString().split('T')[0];
        const weekEnd = addDays(new Date(), 7).toISOString();
        
        let filters = { guild_id: interaction.guildId };
        
        switch (filter) {
          case 'upcoming':
            filters.upcoming = true;
            break;
          case 'mine':
            filters.upcoming = true;
            filters.user_id = interaction.user.id;
            break;
          case 'today':
            filters.start_after = today;
            filters.start_before = today + 'T23:59:59';
            break;
          case 'week':
            filters.start_after = now;
            filters.start_before = weekEnd;
            break;
        }
        
        const meetings = await db.getMeetings(filters);
        const title = {
          upcoming: '📅 Upcoming Meetings',
          mine: '👤 My Meetings',
          today: '📆 Today\'s Meetings',
          week: '📆 This Week\'s Meetings'
        }[filter];
        
        const embed = createMeetingListEmbed(meetings, title);
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'update': {
        const id = interaction.options.getInteger('id');
        const meeting = await db.getMeeting(id);
        
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${id} not found.`)], ephemeral: true });
        }
        
        if (meeting.created_by !== interaction.user.id) {
          return interaction.reply({ embeds: [createErrorEmbed('Permission Denied', 'Only the meeting creator can update it.')], ephemeral: true });
        }
        
        const updates = {};
        
        if (interaction.options.getString('title')) {
          updates.title = interaction.options.getString('title');
        }
        if (interaction.options.getString('time')) {
          const timeData = parseMeetingTime(interaction.options.getString('time'));
          if (timeData) {
            updates.start_time = timeData.start_time;
            updates.end_time = timeData.end_time;
          }
        }
        if (interaction.options.getString('description')) {
          updates.description = interaction.options.getString('description');
        }
        if (interaction.options.getString('agenda')) {
          updates.agenda = interaction.options.getString('agenda');
        }
        
        await db.updateMeeting(id, updates);
        
        const updatedMeeting = await db.getMeeting(id);
        const embed = await createMeetingEmbed(updatedMeeting, db);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Meeting Updated', `Meeting **#${id}** has been updated.`), embed] 
        });
        break;
      }
      
      case 'cancel': {
        const id = interaction.options.getInteger('id');
        const meeting = await db.getMeeting(id);
        
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${id} not found.`)], ephemeral: true });
        }
        
        if (meeting.created_by !== interaction.user.id) {
          return interaction.reply({ embeds: [createErrorEmbed('Permission Denied', 'Only the meeting creator can cancel it.')], ephemeral: true });
        }
        
        await db.cancelMeeting(id);
        await interaction.reply({ 
          embeds: [createWarningEmbed('Meeting Cancelled', `**"${meeting.title}"** (meeting #${id}) has been cancelled.`)],
          ephemeral: false
        });
        break;
      }
    }
  },

  // ==================== PARTICIPANT COMMANDS ====================

  async participant(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'add': {
        const meetingId = interaction.options.getInteger('meeting_id');
        const user = interaction.options.getUser('user');
        const required = interaction.options.getBoolean('required') ?? true;
        
        const meeting = await db.getMeeting(meetingId);
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${meetingId} not found.`)], ephemeral: true });
        }
        
        await db.addMeetingParticipant(meetingId, user.id, required);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Participant Added', `**${user.username}** has been added to meeting **"${meeting.title}"**.`)],
          ephemeral: true
        });
        break;
      }
      
      case 'remove': {
        const meetingId = interaction.options.getInteger('meeting_id');
        const user = interaction.options.getUser('user');
        
        const meeting = await db.getMeeting(meetingId);
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${meetingId} not found.`)], ephemeral: true });
        }
        
        await db.removeMeetingParticipant(meetingId, user.id);
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Participant Removed', `**${user.username}** has been removed from meeting **"${meeting.title}"**.`)],
          ephemeral: true
        });
        break;
      }
    }
  },

  // ==================== RSVP COMMANDS ====================

  async rsvp(interaction) {
    const meetingId = interaction.options.getInteger('meeting_id');
    const response = interaction.options.getString('response');
    
    const meeting = await db.getMeeting(meetingId);
    if (!meeting || meeting.guild_id !== interaction.guildId) {
      return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${meetingId} not found.`)], ephemeral: true });
    }
    
    await db.setRSVP(meetingId, interaction.user.id, response);
    
    const responseEmbeds = {
      accepted: createSuccessEmbed('RSVP: Attending', `You're attending **"${meeting.title}"**`),
      declined: createInfoEmbed('RSVP: Declined', `You declined **"${meeting.title}"**`),
      tentative: createInfoEmbed('RSVP: Tentative', `You're tentative for **"${meeting.title}"**`)
    };
    
    await interaction.reply({ 
      embeds: [responseEmbeds[response]],
      ephemeral: true
    });
  },

  // ==================== MEETING NOTES COMMANDS ====================

  async meetingnote(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'add': {
        const meetingId = interaction.options.getInteger('meeting_id');
        const content = interaction.options.getString('content');
        
        const meeting = await db.getMeeting(meetingId);
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${meetingId} not found.`)], ephemeral: true });
        }
        
        await db.addMeetingNote(meetingId, interaction.user.id, content, 'note');
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Note Added', `Your note on **"${meeting.title}"** has been saved.`)],
          ephemeral: true
        });
        break;
      }
      
      case 'decision': {
        const meetingId = interaction.options.getInteger('meeting_id');
        const content = interaction.options.getString('content');
        
        const meeting = await db.getMeeting(meetingId);
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${meetingId} not found.`)], ephemeral: true });
        }
        
        await db.addMeetingNote(meetingId, interaction.user.id, content, 'decision');
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Decision Logged', `Decision recorded for **"${meeting.title}"**.`)],
          ephemeral: true
        });
        break;
      }
      
      case 'action': {
        const meetingId = interaction.options.getInteger('meeting_id');
        const content = interaction.options.getString('content');
        const assignTo = interaction.options.getUser('assign');
        
        const meeting = await db.getMeeting(meetingId);
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${meetingId} not found.`)], ephemeral: true });
        }
        
        // Create a task from action item
        let taskId = null;
        if (assignTo) {
          taskId = await db.createTask({
            guild_id: interaction.guildId,
            channel_id: interaction.channelId,
            created_by: interaction.user.id,
            assigned_to: assignTo.id,
            title: `Action: ${content.slice(0, 50)}`,
            description: `Action item from meeting "${meeting.title}":\n${content}`,
            urgency: 'medium',
            deadline: null,
            estimated_hours: null
          });
        }
        
        await db.addMeetingNote(meetingId, interaction.user.id, content, 'action_item', taskId);
        
        const desc = assignTo 
          ? `Action item created and task assigned to **${assignTo.username}**.`
          : 'Action item created.';
        
        await interaction.reply({ 
          embeds: [createSuccessEmbed('Action Item Created', desc)],
          ephemeral: true
        });
        break;
      }
      
      case 'list': {
        const meetingId = interaction.options.getInteger('meeting_id');
        const meeting = await db.getMeeting(meetingId);
        
        if (!meeting || meeting.guild_id !== interaction.guildId) {
          return interaction.reply({ embeds: [createErrorEmbed('Meeting Not Found', `Meeting #${meetingId} not found.`)], ephemeral: true });
        }
        
        const notes = await db.getMeetingNotes(meetingId);
        const embed = createMeetingNotesEmbed(meeting, notes);
        
        await interaction.reply({ embeds: [embed] });
        break;
      }
    }
  },

  // ==================== CALENDAR COMMANDS ====================

  async calendar(interaction) {
    const period = interaction.options.getString('period') || 'week';
    
    const now = new Date();
    let startDate, endDate;
    
    switch (period) {
      case 'today':
        startDate = now;
        endDate = now;
        break;
      case 'week':
        startDate = now;
        endDate = addDays(now, 7);
        break;
      case 'month':
        startDate = now;
        endDate = addDays(now, 30);
        break;
      case '7days':
        startDate = now;
        endDate = addDays(now, 7);
        break;
      case '30days':
        startDate = now;
        endDate = addDays(now, 30);
        break;
      default:
        startDate = now;
        endDate = addDays(now, 7);
    }
    
    const events = await db.getCalendarEvents(
      interaction.guildId,
      startDate.toISOString().split('T')[0],
      endDate.toISOString().split('T')[0]
    );
    
    const embed = createCalendarEmbed(events, startDate, endDate);
    await interaction.reply({ embeds: [embed] });
  },

  // ==================== AVAILABILITY COMMAND ====================
  
  async availability(interaction) {
    const subcommand = interaction.options.getSubcommand();
    
    // Helper to get current week start (Monday)
    const getMondayOfWeek = () => {
      const now = new Date();
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(now.setDate(diff));
      monday.setHours(0, 0, 0, 0);
      return monday.toISOString().split('T')[0];
    };
    
    switch (subcommand) {
      case 'set': {
        const jsonData = interaction.options.getString('data');
        
        // If JSON data provided (for AI/bot use), parse and save directly
        if (jsonData) {
          try {
            const data = JSON.parse(jsonData);
            const weekStart = getMondayOfWeek();
            await db.setUserAvailability(interaction.user.id, interaction.guildId, weekStart, data);
            
            const summary = Object.entries(data)
              .filter(([day, ranges]) => ranges && ranges.length > 0)
              .map(([day, ranges]) => {
                const dayLabel = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }[day];
                return `**${dayLabel}:** ${ranges.map(r => `${r.start}-${r.end}`).join(', ')}`;
              }).join('\n');
            
            const embed = createSuccessEmbed(
              'Availability Set',
              `Availability has been saved for <@${interaction.user.id}>:\n\n${summary || 'No availability set.'}`
            );
            embed.setFooter({ text: `Data: ${JSON.stringify({ user_id: interaction.user.id, week: weekStart, availability: data })}` });
            
            return interaction.reply({ embeds: [embed] });
          } catch (error) {
            return interaction.reply({
              embeds: [createErrorEmbed('Invalid JSON', 'Could not parse the provided JSON data.')],
              ephemeral: true
            });
          }
        }
        
        // Otherwise, show interactive wizard
        return showAvailabilityModal(interaction);
      }
      
      case 'view': {
        const targetUser = interaction.options.getUser('user') || interaction.user;
        const weekStart = getMondayOfWeek();
        
        const availability = await db.getUserAvailability(targetUser.id, interaction.guildId, weekStart);
        
        if (!availability || !availability.availability_data) {
          return interaction.reply({
            embeds: [createInfoEmbed('No Availability Set', `${targetUser.id === interaction.user.id ? 'You have' : `<@${targetUser.id}> has`} not set availability for this week yet.`)],
            ephemeral: true
          });
        }
        
        const data = availability.availability_data;
        const summary = Object.entries(data)
          .filter(([day, ranges]) => ranges && ranges.length > 0)
          .map(([day, ranges]) => {
            const dayLabel = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }[day];
            return `**${dayLabel}:** ${ranges.map(r => `${r.start}-${r.end}`).join(', ')}`;
          }).join('\n');
        
        const embed = createSuccessEmbed(
          `${targetUser.username}'s Availability`,
          summary || 'No times set.'
        );
        embed.setFooter({ text: `Data: ${JSON.stringify({ user_id: targetUser.id, week: weekStart, availability: data })}` });
        
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'team': {
        const weekStart = getMondayOfWeek();
        const allAvailability = await db.getGuildAvailability(interaction.guildId, weekStart);
        
        if (!allAvailability || allAvailability.length === 0) {
          return interaction.reply({
            embeds: [createInfoEmbed('No Team Availability', 'No one has set their availability for this week yet.')],
            ephemeral: true
          });
        }
        
        const teamSummary = allAvailability.map(avail => {
          const data = avail.availability_data;
          const days = Object.entries(data)
            .filter(([day, ranges]) => ranges && ranges.length > 0)
            .map(([day, ranges]) => {
              const dayLabel = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }[day];
              return `  ${dayLabel}: ${ranges.map(r => `${r.start}-${r.end}`).join(', ')}`;
            }).join('\n');
          return `<@${avail.user_id}>:\n${days || '  No times set'}`;
        }).join('\n\n');
        
        const embed = createInfoEmbed(
          'Team Availability This Week',
          teamSummary
        );
        embed.setFooter({ text: `Week starting: ${weekStart}` });
        
        await interaction.reply({ embeds: [embed] });
        break;
      }
      
      case 'clear': {
        const weekStart = getMondayOfWeek();
        await db.setUserAvailability(interaction.user.id, interaction.guildId, weekStart, {
          mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: []
        });
        
        await interaction.reply({
          embeds: [createSuccessEmbed('Availability Cleared', 'Your availability for this week has been cleared.')],
          ephemeral: true
        });
        break;
      }
    }
  }
};

// ==================== HELP COMMAND ====================

async function helpHandler(interaction) {
  const category = interaction.options.getString('category');
  const { createHelpEmbed, createCategoryHelpEmbed } = require('./embeds');
  
  if (!category) {
    // Show main help menu
    const embed = createHelpEmbed();
    await interaction.reply({ embeds: [embed] });
  } else {
    // Show category-specific help
    const embed = createCategoryHelpEmbed(category);
    await interaction.reply({ embeds: [embed] });
  }
}

// Add help handler to commandHandlers
commandHandlers.help = helpHandler;

// Event: Bot ready
client.once(Events.ClientReady, () => {
  console.log(`🤖 Logged in as ${client.user.tag}!`);
  
  // Start alert cron jobs
  startAlertSystem();
});

// Safe reply helper — handles all edge cases
async function safeReply(interaction, options) {
  try {
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(options);
    } else {
      await interaction.reply(options);
    }
  } catch (e) {
    console.error('Failed to respond to interaction:', e.message);
  }
}

// Event: Interaction created — handles commands, buttons, modals, and selects
client.on(Events.InteractionCreate, async interaction => {
  // Handle slash commands
  if (interaction.isChatInputCommand()) {
    const handler = commandHandlers[interaction.commandName];
    if (!handler) return;
    
    try {
      await handler(interaction);
    } catch (error) {
      console.error('Command error:', error.message);
      await safeReply(interaction, {
        embeds: [createErrorEmbed('Something Went Wrong', 'An error occurred while processing your command. Please try again.')],
        ephemeral: true
      });
    }
    return;
  }

  // Handle modal submissions
  if (interaction.isModalSubmit()) {
    try {
      if (interaction.customId === 'task_create_modal') {
        await handleTaskModalSubmit(interaction);
      } else if (interaction.customId === 'meeting_create_modal') {
        await handleMeetingModalSubmit(interaction);
      } else if (interaction.customId.startsWith('availability_time_')) {
        const day = interaction.customId.replace('availability_time_', '');
        await handleAvailabilityTimeInput(interaction, day, db);
      }
    } catch (error) {
      console.error('Modal submit error:', error.message);
      await safeReply(interaction, {
        embeds: [createErrorEmbed('Something Went Wrong', 'Failed to process your input. Please try the command again.')],
        ephemeral: true
      });
    }
    return;
  }

  // Handle button clicks
  if (interaction.isButton()) {
    try {
      // Acknowledge immediately to prevent timeout
      if (interaction.customId.startsWith('urgency_')) {
        const urgency = interaction.customId.replace('urgency_', '');
        await handleUrgencySelect(interaction, urgency);
        return;
      }

      if (interaction.customId === 'task_skip_assign') {
        await handleAssignSelect(interaction, [], db, notifyAssignees);
        return;
      }

      if (interaction.customId === 'meeting_skip_participants') {
        await handleMeetingParticipantSelect(interaction, [], db, client, notifyMeetingParticipants);
        return;
      }

      // Handle RSVP buttons (accept or decline, from DM or server)
      if (interaction.customId.startsWith('meeting_rsvp_accept_') || interaction.customId.startsWith('meeting_rsvp_decline_')) {
        const isAccept = interaction.customId.startsWith('meeting_rsvp_accept_');
        const meetingId = parseInt(interaction.customId.replace(isAccept ? 'meeting_rsvp_accept_' : 'meeting_rsvp_decline_', ''));
        const response = isAccept ? 'accepted' : 'declined';

        await db.setRSVP(meetingId, interaction.user.id, response);
        console.log(`${isAccept ? '✅' : '❌'} ${interaction.user.tag} ${response} meeting #${meetingId}`);

        const isDM = !interaction.guild;

        if (isDM) {
          // In DM: replace the DM message with confirmation, remove buttons
          const confirmEmbed = isAccept
            ? createSuccessEmbed('✅ RSVP Confirmed', `You've **accepted** the meeting invitation!\n\nMeeting ID: #${meetingId}`)
            : createInfoEmbed('❌ RSVP Declined', `You've **declined** the meeting invitation.\n\nMeeting ID: #${meetingId}`);
          await interaction.update({
            embeds: [confirmEmbed],
            components: []
          });
        } else {
          // In server: send ephemeral confirmation (don't touch the server embed)
          await interaction.reply({
            embeds: [isAccept
              ? createSuccessEmbed('✅ Accepted', `You've **accepted** meeting #${meetingId}!`)
              : createInfoEmbed('❌ Declined', `You've **declined** meeting #${meetingId}.`)
            ],
            ephemeral: true
          });
        }

        // Update the original server embed with live RSVP status + keep buttons
        await updateMeetingRsvpEmbed(meetingId);
        return;
      }
    } catch (error) {
      console.error('Button interaction error:', error.message);
      await safeReply(interaction, {
        embeds: [createErrorEmbed('Interaction Expired', 'That button has expired. Please start over.')],
        ephemeral: true
      });
    }
    return;
  }

  // Handle user select menus
  if (interaction.isUserSelectMenu()) {
    try {
      if (interaction.customId === 'task_assign_user') {
        const selectedUserIds = interaction.values || [];
        await handleAssignSelect(interaction, selectedUserIds, db, notifyAssignees);
        return;
      }

      if (interaction.customId === 'meeting_participant_select') {
        const selectedUserIds = interaction.values || [];
        await handleMeetingParticipantSelect(interaction, selectedUserIds, db, client, notifyMeetingParticipants);
        return;
      }
    } catch (error) {
      console.error('Select menu error:', error.message);
      await safeReply(interaction, {
        embeds: [createErrorEmbed('Interaction Expired', 'That menu has expired. Please start over.')],
        ephemeral: true
      });
    }
    return;
  }

  // Handle string select menus (for availability day selection)
  if (interaction.isStringSelectMenu()) {
    try {
      if (interaction.customId === 'availability_day_select') {
        const selectedDays = interaction.values || [];
        await handleAvailabilityDaySelect(interaction, selectedDays);
        return;
      }
    } catch (error) {
      console.error('String select menu error:', error.message);
      await safeReply(interaction, {
        embeds: [createErrorEmbed('Interaction Expired', 'That menu has expired. Please start over with `/availability set`.')],
        ephemeral: true
      });
    }
    return;
  }
});

// Alert System
function startAlertSystem() {
  // Check every hour for task alerts
  cron.schedule('0 * * * *', async () => {
    console.log('🔔 Running alert checks...');
    await checkDeadlineAlerts();
    await checkUrgentTaskAlerts();
  });
  
  // Check every minute for meeting reminders (15 min before)
  cron.schedule('* * * * *', async () => {
    await checkMeetingReminders();
  });

  // Sunday 10 AM - Reset availability and send reminder
  // Cron format: minute hour day-of-month month day-of-week
  // '0 10 * * 0' = Every Sunday at 10:00 AM
  cron.schedule('0 10 * * 0', async () => {
    console.log('📅 Resetting weekly availability...');
    await resetWeeklyAvailability();
  });
  
  console.log('⏰ Alert system started!');
}

async function checkDeadlineAlerts() {
  const guilds = client.guilds.cache;
  
  for (const guild of guilds.values()) {
    const tasks = await db.getTasksWithDeadlines(guild.id);
    
    for (const task of tasks) {
      if (!task.assigned_to || !task.deadline) continue;
      
      const deadline = new Date(task.deadline);
      const daysLeft = differenceInDays(deadline, new Date());
      
      let alertType = null;
      
      if (isPast(deadline) && !isToday(deadline)) {
        alertType = 'overdue';
      } else if (isTomorrow(deadline)) {
        alertType = 'deadline1day';
      } else if (daysLeft === 3) {
        alertType = 'deadline3days';
      }
      
      if (alertType) {
        // DM all assignees
        const assigneeIds = task.assigned_to.split(',').map(id => id.trim()).filter(Boolean);
        let anySent = false;
        for (const assigneeId of assigneeIds) {
          const alreadySent = await db.getRecentReminders(task.id, assigneeId, alertType, 24);
          if (!alreadySent) {
            await sendAlertToUser(task, alertType, assigneeId);
            anySent = true;
          }
        }
        
        // For 1-day-before deadline, also send a server channel message (once)
        if (alertType === 'deadline1day' && anySent) {
          await sendServerDeadlineReminder(task);
        }
      }
    }
  }
}

async function sendServerDeadlineReminder(task) {
  try {
    const channel = await client.channels.fetch(task.channel_id);
    if (!channel) return;
    
    const embed = createDeadlineServerReminderEmbed(task);
    await channel.send({ embeds: [embed] });
    console.log(`📢 Sent server deadline reminder for task #${task.id} in channel ${channel.name}`);
  } catch (error) {
    console.error(`Failed to send server reminder for task #${task.id}:`, error.message);
  }
}

async function checkUrgentTaskAlerts() {
  const guilds = client.guilds.cache;
  
  for (const guild of guilds.values()) {
    const tasks = await db.getTasks({ 
      guild_id: guild.id, 
      status: 'pending' 
    });
    
    const urgentTasks = tasks.filter(t => 
      ['high', 'critical'].includes(t.urgency) && t.assigned_to
    );
    
    for (const task of urgentTasks) {
      const assigneeIds = task.assigned_to.split(',').map(id => id.trim()).filter(Boolean);
      for (const assigneeId of assigneeIds) {
        const settings = await db.getUserSettings(assigneeId);
        
        if (!settings || !settings.alerts_enabled) continue;
        
        const hoursSinceLast = settings.urgent_alert_hours || 4;
        const alreadySent = await db.getRecentReminders(
          task.id, 
          assigneeId, 
          'urgent', 
          hoursSinceLast
        );
        
        if (!alreadySent) {
          await sendAlertToUser(task, 'urgent', assigneeId);
        }
      }
    }
  }
}

async function sendAlertToUser(task, alertType, userId) {
  try {
    const user = await client.users.fetch(userId);
    if (!user) return;
    
    // Use the dedicated deadline reminder embed for 1-day-before alerts
    const embed = alertType === 'deadline1day'
      ? createDeadlineReminderEmbed(task)
      : createAlertEmbed(task, alertType);
    
    await user.send({ embeds: [embed] });
    
    await db.logReminder(task.id, userId, alertType);
    console.log(`📨 Sent ${alertType} alert for task #${task.id} to ${user.tag}`);
  } catch (error) {
    console.error(`Failed to send alert for task #${task.id} to ${userId}:`, error.message);
  }
}

// ==================== MEETING REMINDER SYSTEM ====================

async function checkMeetingReminders() {
  try {
    // Get meetings starting in the next 15 minutes
    const meetings = await db.getUpcomingMeetingsForReminders(15);
    
    for (const meeting of meetings) {
      // Get WhatsApp group ID for this guild
      const guildSettings = await db.getGuildSettings(meeting.guild_id);
      const whatsappGroupId = guildSettings?.whatsapp_group_id;
      
      // Send Discord reminders to all participants
      for (const userId of meeting.participant_ids) {
        const alreadySent = await db.getRecentMeetingReminder(meeting.id, userId, '15min');
        if (!alreadySent) {
          await sendMeetingReminder(meeting, userId);
        }
      }
      
      // Send WhatsApp reminder to group
      if (whatsappGroupId && whatsapp.isConfigured()) {
        const alreadySentWhatsApp = await db.getRecentMeetingReminder(meeting.id, 'whatsapp_group', '15min');
        if (!alreadySentWhatsApp) {
          const participants = await db.getMeetingParticipants(meeting.id);
          await sendWhatsAppMeetingReminder(meeting, participants, whatsappGroupId);
        }
      }
      
      // Mark reminder as sent for this meeting
      await db.markMeetingReminderSent(meeting.id);
      console.log(`📨 Sent 15min reminder for meeting #${meeting.id}`);
    }
  } catch (error) {
    console.error('Error checking meeting reminders:', error);
  }
}

async function sendMeetingReminder(meeting, userId) {
  try {
    const user = await client.users.fetch(userId);
    if (!user) return;
    
    const embed = createMeetingReminderEmbed(meeting);
    
    if (meeting.meeting_url) {
      embed.addFields({ name: '🔗 Join Meeting', value: `[Click to Join](${meeting.meeting_url})`, inline: false });
    }
    
    await user.send({ embeds: [embed] });
    await db.logMeetingReminder(meeting.id, userId, '15min');
    console.log(`📨 Sent meeting reminder to ${user.tag} for meeting #${meeting.id}`);
  } catch (error) {
    console.error(`Failed to send meeting reminder to ${userId}:`, error);
  }
}

async function sendWhatsAppMeetingReminder(meeting, participants, groupId) {
  try {
    const success = await whatsapp.sendMeetingReminder(groupId, meeting, participants);
    if (success) {
      await db.logMeetingReminder(meeting.id, 'whatsapp_group', '15min');
      console.log(`📱 WhatsApp reminder sent for meeting #${meeting.id}`);
    }
  } catch (error) {
    console.error(`Failed to send WhatsApp reminder for meeting #${meeting.id}:`, error);
  }
}

// Update the server meeting embed with live RSVP status
async function updateMeetingRsvpEmbed(meetingId) {
  try {
    const meeting = await db.getMeeting(meetingId);
    if (!meeting || !meeting.rsvp_message_id || !meeting.rsvp_channel_id) return;

    const rsvps = await db.getMeetingRSVPs(meetingId);
    const participants = await db.getMeetingParticipants(meetingId);

    const accepted = rsvps.filter(r => r.response === 'accepted').map(r => `<@${r.user_id}>`);
    const declined = rsvps.filter(r => r.response === 'declined').map(r => `<@${r.user_id}>`);
    const respondedIds = rsvps.map(r => r.user_id);
    const pending = participants.filter(p => !respondedIds.includes(p.user_id)).map(p => `<@${p.user_id}>`);

    // Build updated embed
    const embed = createInfoEmbed(
      '📅 Meeting: ' + meeting.title,
      `📅 **Time:** ${new Date(meeting.start_time).toLocaleString()}\n👤 **Organized by:** <@${meeting.created_by}>\n${meeting.description ? `📋 **Details:** ${meeting.description}\n` : ''}`
    );

    if (accepted.length > 0) {
      embed.addFields({ name: `✅ Accepted (${accepted.length})`, value: accepted.join(', '), inline: false });
    }
    if (declined.length > 0) {
      embed.addFields({ name: `❌ Declined (${declined.length})`, value: declined.join(', '), inline: false });
    }
    if (pending.length > 0) {
      embed.addFields({ name: `⏳ Pending (${pending.length})`, value: pending.join(', '), inline: false });
    }

    embed.setFooter({ text: `Meeting ID: ${meetingId}` });

    const rsvpButtons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`meeting_rsvp_accept_${meetingId}`)
        .setLabel(`Accept (${accepted.length})`)
        .setEmoji('✅')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`meeting_rsvp_decline_${meetingId}`)
        .setLabel(`Decline (${declined.length})`)
        .setEmoji('❌')
        .setStyle(ButtonStyle.Danger)
    );

    // Find the channel and edit the message
    const channel = await client.channels.fetch(meeting.rsvp_channel_id);
    if (!channel) return;

    const message = await channel.messages.fetch(meeting.rsvp_message_id);
    if (!message) return;

    await message.edit({
      content: message.content,
      embeds: [embed],
      components: [rsvpButtons]
    });
  } catch (error) {
    console.error(`Failed to update RSVP embed for meeting #${meetingId}:`, error.message);
  }
}

// Reset weekly availability and send reminder to all guilds
async function resetWeeklyAvailability() {
  const guilds = client.guilds.cache;
  
  // Helper to get Monday of current week
  const getMondayOfWeek = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday.toISOString().split('T')[0];
  };

  const weekStart = getMondayOfWeek();
  
  for (const guild of guilds.values()) {
    try {
      // Clear all availability for this week (we're starting fresh)
      // Actually, don't delete old data - just send reminder
      // (Users can still view last week's data if they want)
      
      // Find a general channel to post in
      const channel = guild.channels.cache.find(
        ch => ch.name === 'general' || ch.name === 'availability' || ch.name === 'team'
      ) || guild.systemChannel;
      
      if (!channel) {
        console.log(`⚠️ No suitable channel found in guild ${guild.name} for availability reminder`);
        continue;
      }
      
      const embed = createInfoEmbed(
        '📅 Weekly Availability Reset',
        `@everyone\n\n**It's Sunday!** Time to set your availability for the week.\n\nUse \`/availability set\` to let the team know when you're available.\n\n**Week starting:** ${weekStart}`
      );
      
      await channel.send({ 
        content: '@everyone', 
        embeds: [embed] 
      });
      
      console.log(`📅 Sent availability reminder to ${guild.name}`);
    } catch (error) {
      console.error(`Failed to send availability reminder to guild ${guild.id}:`, error);
    }
  }
}

// Login
client.login(process.env.DISCORD_TOKEN);
