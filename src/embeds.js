const { EmbedBuilder } = require('discord.js');
const { format, formatDistanceToNow, isPast, isToday, isTomorrow, differenceInDays } = require('date-fns');

const URGENCY_COLORS = {
  low: 0x22c55e,      // Green
  medium: 0x3b82f6,   // Blue  
  high: 0xf59e0b,     // Orange
  critical: 0xef4444  // Red
};

const URGENCY_EMOJIS = {
  low: '🟢',
  medium: '🔵',
  high: '🟠',
  critical: '🔴'
};

const STATUS_EMOJIS = {
  pending: '⏳',
  'in-progress': '🔄',
  completed: '✅',
  blocked: '⛔'
};

const LEVEL_EMOJIS = ['🥉', '🥈', '🥇', '💎', '👑', '🔥', '⚡', '🌟', '🚀', '🎯'];

function formatDeadline(deadline) {
  if (!deadline) return null;
  const date = new Date(deadline);
  const now = new Date();
  
  if (isPast(date) && !isToday(date)) {
    return `⚠️ **OVERDUE** - ${formatDistanceToNow(date)} ago`;
  }
  if (isToday(date)) {
    return '🔥 **DUE TODAY**';
  }
  if (isTomorrow(date)) {
    return '⏰ **Tomorrow**';
  }
  
  const daysLeft = differenceInDays(date, now);
  if (daysLeft <= 3) {
    return `⏰ **${daysLeft} days** - ${format(date, 'MMM d')}`;
  }
  
  return `📅 ${format(date, 'MMM d, yyyy')}`;
}

function createProgressBar(completed, total) {
  if (total === 0) return '';
  const percentage = Math.round((completed / total) * 100);
  const filled = Math.round((percentage / 100) * 10);
  const empty = 10 - filled;
  
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  return `\`${bar}\` **${percentage}%** (${completed}/${total})`;
}

function formatDuration(seconds) {
  if (!seconds || seconds < 60) return `${seconds || 0}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

async function createTaskEmbed(task, db) {
  const checklist = await db.getChecklistItems(task.id);
  const completedCount = checklist.filter(i => i.completed).length;
  
  // Check if task is blocked
  const isBlocked = await db.checkTaskBlocked(task.id);
  const dependencies = await db.getTaskDependencies(task.id);
  
  const embed = new EmbedBuilder()
    .setColor(URGENCY_COLORS[task.urgency] || URGENCY_COLORS.medium)
    .setTitle(`${isBlocked ? '⛔ ' : URGENCY_EMOJIS[task.urgency]} ${task.title}`)
    .setDescription(task.description || 'No description provided')
    .addFields(
      { 
        name: '📊 Status', 
        value: `${isBlocked ? STATUS_EMOJIS.blocked : STATUS_EMOJIS[task.status]} ${isBlocked ? 'BLOCKED' : task.status.toUpperCase()}`, 
        inline: true 
      },
      { 
        name: '🚨 Urgency', 
        value: `${URGENCY_EMOJIS[task.urgency]} ${task.urgency.toUpperCase()}`, 
        inline: true 
      }
    )
    .setFooter({ text: `Task ID: #${task.id}` })
    .setTimestamp();

  // Add deadline field
  if (task.deadline) {
    const deadlineText = formatDeadline(task.deadline);
    embed.addFields({ name: '📅 Deadline', value: deadlineText, inline: true });
  }

  // Add estimated hours
  if (task.estimated_hours) {
    embed.addFields({ 
      name: '⏱️ Estimated', 
      value: `${task.estimated_hours}h`, 
      inline: true 
    });
  }

  // Add total time tracked
  const totalTime = await db.getTotalTimeTracked(task.id);
  if (totalTime > 0) {
    embed.addFields({ 
      name: '⏱️ Time Tracked', 
      value: formatDuration(totalTime), 
      inline: true 
    });
  }

  // Add assigned users (supports comma-separated IDs)
  if (task.assigned_to) {
    const assigneeIds = task.assigned_to.split(',').map(id => id.trim()).filter(Boolean);
    const assigneeList = assigneeIds.map(id => `<@${id}>`).join(', ');
    embed.addFields({ 
      name: assigneeIds.length > 1 ? '👥 Assigned To' : '👤 Assigned To', 
      value: assigneeList, 
      inline: true 
    });
  }

  // Add dependencies if any
  if (dependencies.length > 0) {
    const depText = dependencies.map(d => {
      const status = d.status === 'completed' ? '✅' : '⏳';
      return `${status} #${d.id}: ${d.title.slice(0, 30)}${d.title.length > 30 ? '...' : ''}`;
    }).join('\n');
    
    embed.addFields({
      name: `⛓️ Dependencies (${dependencies.length})`,
      value: depText
    });
  }

  // Add checklist
  if (checklist.length > 0) {
    const checklistText = checklist.map(item => {
      const checkbox = item.completed ? '☑️' : '⬜';
      const text = item.completed ? `~~${item.content}~~` : item.content;
      return `${checkbox} ${text}`;
    }).join('\n');
    
    const progressBar = createProgressBar(completedCount, checklist.length);
    
    embed.addFields({
      name: `📋 Checklist ${progressBar}`,
      value: checklistText.slice(0, 1024) || 'No items'
    });
  }

  return embed;
}

function createTaskListEmbed(tasks, title = '📋 Task List') {
  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle(title)
    .setTimestamp();

  if (tasks.length === 0) {
    embed.setDescription('No tasks found! Use `/task create` to add one.');
    return embed;
  }

  const fields = tasks.slice(0, 25).map(task => {
    const deadline = task.deadline ? formatDeadline(task.deadline) : 'No deadline';
    const assigned = task.assigned_to 
      ? task.assigned_to.split(',').map(id => `<@${id.trim()}>`).join(', ')
      : 'Unassigned';
    
    return {
      name: `${URGENCY_EMOJIS[task.urgency]} #${task.id}: ${task.title.slice(0, 50)}`,
      value: `${STATUS_EMOJIS[task.status]} ${deadline} | 👤 ${assigned}`,
      inline: false
    };
  });

  embed.addFields(fields);
  embed.setFooter({ text: `Showing ${tasks.length} task(s)` });

  return embed;
}

function createDashboardEmbed(stats) {
  const { total, completed, urgent, overdue } = stats;
  const pending = total - completed;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle('📊 Task Dashboard')
    .setDescription('Team task overview')
    .addFields(
      { name: '📋 Total Tasks', value: total.toString(), inline: true },
      { name: '✅ Completed', value: completed.toString(), inline: true },
      { name: '⏳ Pending', value: pending.toString(), inline: true },
      { name: '🚨 Urgent', value: urgent.toString(), inline: true },
      { name: '⚠️ Overdue', value: overdue.toString(), inline: true },
      { name: '📈 Completion', value: `${completionRate}%`, inline: true }
    )
    .setTimestamp();
}

function createAlertEmbed(task, alertType) {
  const titles = {
    urgent: `🚨 URGENT TASK REMINDER`,
    deadline3days: `⏰ DEADLINE APPROACHING`,
    deadline1day: `🔥 DEADLINE TOMORROW`,
    overdue: `⚠️ TASK OVERDUE`,
    unblocked: `✅ TASK UNBLOCKED`
  };

  const colors = {
    urgent: 0xef4444,
    deadline3days: 0xf59e0b,
    deadline1day: 0xef4444,
    overdue: 0x7f1d1d,
    unblocked: 0x22c55e
  };

  const descriptions = {
    urgent: `This **${task.urgency.toUpperCase()}** priority task needs your attention!`,
    deadline3days: `This task is due in **3 days**!`,
    deadline1day: `This task is **due tomorrow**!`,
    overdue: `This task is **overdue**! Please update or complete it.`,
    unblocked: `A dependency has been completed! This task is now **unblocked**.`
  };

  return new EmbedBuilder()
    .setColor(colors[alertType] || 0x6366f1)
    .setTitle(titles[alertType] || '⏰ Task Reminder')
    .setDescription(descriptions[alertType] || 'Task reminder')
    .addFields(
      { name: '📝 Task', value: task.title, inline: false },
      { name: '📅 Deadline', value: formatDeadline(task.deadline) || 'No deadline', inline: true },
      { name: '🚨 Urgency', value: task.urgency.toUpperCase(), inline: true }
    )
    .setFooter({ text: `Task ID: #${task.id}` })
    .setTimestamp();
}

function createCommentsEmbed(task, comments) {
  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle(`💬 Comments on "${task.title.slice(0, 40)}"`)
    .setFooter({ text: `Task #${task.id}` })
    .setTimestamp();

  if (comments.length === 0) {
    embed.setDescription('No comments yet. Use `/comment add` to add one!');
    return embed;
  }

  const description = comments.map(c => {
    const timeAgo = formatDistanceToNow(new Date(c.created_at), { addSuffix: true });
    return `**<@${c.user_id}>** • ${timeAgo}\n${c.content.slice(0, 200)}${c.content.length > 200 ? '...' : ''}`;
  }).join('\n\n');

  embed.setDescription(description.slice(0, 4096));
  return embed;
}

function createActivityEmbed(task, activities) {
  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle(`📋 Activity Log: "${task.title.slice(0, 40)}"`)
    .setFooter({ text: `Task #${task.id}` })
    .setTimestamp();

  if (activities.length === 0) {
    embed.setDescription('No activity recorded yet.');
    return embed;
  }

  const description = activities.map(a => {
    const timeAgo = formatDistanceToNow(new Date(a.created_at), { addSuffix: true });
    const details = a.details ? ` • ${a.details}` : '';
    return `• **${a.action}** by <@${a.user_id}> ${timeAgo}${details}`;
  }).join('\n');

  embed.setDescription(description.slice(0, 4096));
  return embed;
}

function createStatsEmbed(stats, user) {
  const xpForNextLevel = Math.pow(stats.level, 2) * 100;
  const xpForCurrentLevel = Math.pow(stats.level - 1, 2) * 100;
  const xpInLevel = stats.xp - xpForCurrentLevel;
  const xpNeeded = xpForNextLevel - xpForCurrentLevel;
  const progress = Math.round((xpInLevel / xpNeeded) * 100);
  
  const levelEmoji = LEVEL_EMOJIS[Math.min(stats.level - 1, LEVEL_EMOJIS.length - 1)] || '🌟';
  
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`${levelEmoji} ${user.username}'s Productivity Stats`)
    .setThumbnail(user.displayAvatarURL({ dynamic: true }))
    .addFields(
      { 
        name: '🎮 Level', 
        value: `**${stats.level}**`, 
        inline: true 
      },
      { 
        name: '✨ XP', 
        value: `${stats.xp.toLocaleString()} / ${xpForNextLevel.toLocaleString()}`, 
        inline: true 
      },
      { 
        name: '✅ Tasks Done', 
        value: stats.tasks_completed.toString(), 
        inline: true 
      },
      { 
        name: '🔥 Current Streak', 
        value: `${stats.current_streak} days`, 
        inline: true 
      },
      { 
        name: '🏆 Best Streak', 
        value: `${stats.longest_streak} days`, 
        inline: true 
      },
      { 
        name: '⏱️ Time Tracked', 
        value: formatDuration(stats.total_time_tracked || 0), 
        inline: true 
      }
    )
    .setDescription(`Progress to Level ${stats.level + 1}:\n${createProgressBar(xpInLevel, xpNeeded)}`)
    .setTimestamp();

  return embed;
}

function createLeaderboardEmbed(entries, type = 'xp', guild) {
  const titles = {
    xp: '🏆 XP Leaderboard',
    tasks: '✅ Tasks Completed Leaderboard',
    streak: '🔥 Streak Leaderboard'
  };

  const valueKeys = {
    xp: 'xp',
    tasks: 'tasks_completed',
    streak: 'current_streak'
  };

  const labels = {
    xp: 'XP',
    tasks: 'tasks',
    streak: 'days'
  };

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(titles[type])
    .setTimestamp();

  if (entries.length === 0) {
    embed.setDescription('No stats yet! Complete tasks to earn XP.');
    return embed;
  }

  const medals = ['🥇', '🥈', '🥉'];
  const description = entries.map((entry, index) => {
    const medal = medals[index] || `${index + 1}.`;
    const value = entry[valueKeys[type]];
    return `${medal} <@${entry.user_id}> • **${value.toLocaleString()}** ${labels[type]} • Level ${entry.level}`;
  }).join('\n');

  embed.setDescription(description);
  return embed;
}

function createTimeReportEmbed(task, entries, totalTime) {
  const embed = new EmbedBuilder()
    .setColor(0x3b82f6)
    .setTitle(`⏱️ Time Report: "${task.title.slice(0, 40)}"`)
    .setFooter({ text: `Task #${task.id}` })
    .setTimestamp();

  if (entries.length === 0) {
    embed.setDescription('No time tracked yet.');
    return embed;
  }

  embed.addFields({
    name: '⏱️ Total Time Tracked',
    value: formatDuration(totalTime),
    inline: false
  });

  if (task.estimated_hours) {
    const estimatedSeconds = task.estimated_hours * 3600;
    const diff = totalTime - estimatedSeconds;
    const diffText = diff > 0 
      ? `⚠️ ${formatDuration(diff)} over estimate`
      : `✅ ${formatDuration(Math.abs(diff))} under estimate`;
    
    embed.addFields({
      name: '📊 Estimate vs Actual',
      value: `Estimated: ${task.estimated_hours}h\nActual: ${formatDuration(totalTime)}\n${diffText}`,
      inline: false
    });
  }

  const recentEntries = entries.slice(0, 5).map(e => {
    const date = format(new Date(e.started_at), 'MMM d');
    const duration = e.is_running 
      ? '⏱️ Running...' 
      : formatDuration(e.duration_seconds);
    return `• ${date}: ${duration}`;
  }).join('\n');

  embed.addFields({
    name: '📅 Recent Sessions',
    value: recentEntries || 'No sessions'
  });

  return embed;
}

function createUserTimeReportEmbed(user, entries, days) {
  const totalSeconds = entries.reduce((sum, e) => sum + (e.duration_seconds || 0), 0);
  
  const embed = new EmbedBuilder()
    .setColor(0x3b82f6)
    .setTitle(`⏱️ ${user.username}'s Time Report`)
    .setThumbnail(user.displayAvatarURL({ dynamic: true }))
    .setTimestamp();

  if (entries.length === 0) {
    embed.setDescription(`No time tracked in the last ${days} days.`);
    return embed;
  }

  // Group by task
  const byTask = {};
  entries.forEach(e => {
    if (!byTask[e.task_title]) {
      byTask[e.task_title] = { seconds: 0, count: 0 };
    }
    byTask[e.task_title].seconds += e.duration_seconds || 0;
    byTask[e.task_title].count += 1;
  });

  const taskList = Object.entries(byTask)
    .sort((a, b) => b[1].seconds - a[1].seconds)
    .slice(0, 5)
    .map(([title, data]) => {
      return `• ${title.slice(0, 30)}${title.length > 30 ? '...' : ''}: ${formatDuration(data.seconds)} (${data.count} sessions)`;
    }).join('\n');

  embed.addFields(
    { name: '⏱️ Total Time', value: formatDuration(totalSeconds), inline: true },
    { name: '📝 Sessions', value: entries.length.toString(), inline: true },
    { name: '📅 Period', value: `Last ${days} days`, inline: true },
    { name: '📊 Time by Task', value: taskList || 'No data' }
  );

  return embed;
}

function createTemplatesEmbed(templates) {
  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle('📋 Task Templates')
    .setTimestamp();

  if (templates.length === 0) {
    embed.setDescription('No templates yet. Use `/template create` to add one!');
    return embed;
  }

  const fields = templates.map(t => {
    const checklistCount = t.checklist_items ? t.checklist_items.length : 0;
    return {
      name: `#${t.id}: ${t.name}`,
      value: `${URGENCY_EMOJIS[t.urgency]} ${t.title_template}\n📋 ${checklistCount} checklist items`,
      inline: false
    };
  });

  embed.addFields(fields);
  return embed;
}

function createDependenciesEmbed(task, dependencies, blockedTasks) {
  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle(`⛓️ Dependencies: "${task.title.slice(0, 40)}"`)
    .setFooter({ text: `Task #${task.id}` })
    .setTimestamp();

  // Show what this task depends on
  if (dependencies.length > 0) {
    const depList = dependencies.map(d => {
      const status = d.status === 'completed' ? '✅' : '⏳';
      return `${status} #${d.id}: ${d.title}`;
    }).join('\n');
    embed.addFields({ name: '⛓️ This task depends on:', value: depList });
  } else {
    embed.addFields({ name: '⛓️ This task depends on:', value: 'No dependencies' });
  }

  // Show tasks blocked by this one
  if (blockedTasks.length > 0) {
    const blockedList = blockedTasks.map(t => {
      return `⛔ #${t.id}: ${t.title}`;
    }).join('\n');
    embed.addFields({ name: '🔒 Blocking these tasks:', value: blockedList });
  }

  if (dependencies.length === 0 && blockedTasks.length === 0) {
    embed.setDescription('No dependencies in either direction.');
  }

  return embed;
}

// ==================== MEETING EMBEDS ====================

const RSVP_EMOJIS = {
  accepted: '✅',
  declined: '❌',
  tentative: '❓',
  pending: '⏳'
};

const MEETING_STATUS_COLORS = {
  scheduled: 0x3b82f6,  // Blue
  in_progress: 0x22c55e, // Green
  completed: 0x6b7280,   // Gray
  cancelled: 0xef4444    // Red
};

const MEETING_STATUS_EMOJIS = {
  scheduled: '📅',
  in_progress: '🔴',
  completed: '✅',
  cancelled: '🚫'
};

const RECURRING_EMOJIS = {
  none: '',
  daily: '📅',
  weekly: '📆',
  biweekly: '🗓️',
  monthly: '📊'
};

function formatMeetingTime(startTime, endTime, timezone = 'UTC') {
  const start = new Date(startTime);
  const now = new Date();
  
  let timeText = '';
  
  if (isToday(start)) {
    timeText = `**TODAY** at ${format(start, 'h:mm a')}`;
  } else if (isTomorrow(start)) {
    timeText = `**TOMORROW** at ${format(start, 'h:mm a')}`;
  } else {
    timeText = `${format(start, 'EEEE, MMM d')} at ${format(start, 'h:mm a')}`;
  }
  
  if (endTime) {
    const end = new Date(endTime);
    const duration = Math.round((end - start) / (1000 * 60));
    timeText += ` (${duration} min)`;
  }
  
  const timeUntil = formatDistanceToNow(start, { addSuffix: true });
  timeText += `\n⏰ ${timeUntil}`;
  
  return timeText;
}

async function createMeetingEmbed(meeting, db) {
  const participants = await db.getMeetingParticipants(meeting.id);
  const rsvps = await db.getMeetingRSVPs(meeting.id);
  const rsvpCounts = await db.getRSVPCounts(meeting.id);
  
  const embed = new EmbedBuilder()
    .setColor(MEETING_STATUS_COLORS[meeting.status] || MEETING_STATUS_COLORS.scheduled)
    .setTitle(`${MEETING_STATUS_EMOJIS[meeting.status]} ${meeting.title}`)
    .setDescription(meeting.description || 'No description provided')
    .addFields(
      { 
        name: '🕐 Time', 
        value: formatMeetingTime(meeting.start_time, meeting.end_time, meeting.timezone), 
        inline: false 
      }
    )
    .setFooter({ text: `Meeting ID: #${meeting.id} • Created by` })
    .setTimestamp(new Date(meeting.created_at));

  // Add agenda if present
  if (meeting.agenda) {
    embed.addFields({
      name: '📋 Agenda',
      value: meeting.agenda.slice(0, 1024)
    });
  }

  // Add location or meeting URL
  if (meeting.location) {
    const locationText = meeting.location === 'voice' 
      ? '🔊 Voice Channel' 
      : `📍 ${meeting.location}`;
    embed.addFields({ name: 'Location', value: locationText, inline: true });
  }
  
  if (meeting.meeting_url) {
    embed.addFields({ 
      name: '🔗 Meeting Link', 
      value: `[Join Meeting](${meeting.meeting_url})`, 
      inline: true 
    });
  }

  // Add recurring indicator
  if (meeting.recurring_type && meeting.recurring_type !== 'none') {
    const recurringEmoji = RECURRING_EMOJIS[meeting.recurring_type] || '📅';
    embed.addFields({
      name: '🔁 Recurring',
      value: `${recurringEmoji} ${meeting.recurring_type.charAt(0).toUpperCase() + meeting.recurring_type.slice(1)}`,
      inline: true
    });
  }

  // Add RSVP summary
  const rsvpSummary = `✅ ${rsvpCounts.accepted}  ❌ ${rsvpCounts.declined}  ❓ ${rsvpCounts.tentative}`;
  embed.addFields({ name: '👥 RSVP', value: rsvpSummary, inline: true });

  // Add participants list
  if (participants.length > 0) {
    const participantList = participants.map(p => {
      const rsvp = rsvps.find(r => r.user_id === p.user_id);
      const emoji = rsvp ? RSVP_EMOJIS[rsvp.response] : RSVP_EMOJIS.pending;
      const required = p.is_required ? '*' : '';
      return `${emoji} <@${p.user_id}>${required}`;
    }).join('\n');
    
    embed.addFields({
      name: `Participants (${participants.length})`,
      value: participantList.slice(0, 1024) || 'No participants'
    });
  }

  return embed;
}

function createMeetingListEmbed(meetings, title = '📅 Upcoming Meetings') {
  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle(title)
    .setTimestamp();

  if (meetings.length === 0) {
    embed.setDescription('No upcoming meetings! Use `/meeting create` to schedule one.');
    return embed;
  }

  const fields = meetings.slice(0, 25).map(meeting => {
    const start = new Date(meeting.start_time);
    const timeText = isToday(start) 
      ? `Today at ${format(start, 'h:mm a')}`
      : isTomorrow(start)
        ? `Tomorrow at ${format(start, 'h:mm a')}`
        : format(start, 'EEE, MMM d');
    
    const recurring = meeting.recurring_type && meeting.recurring_type !== 'none' ? '🔁' : '';
    
    return {
      name: `${MEETING_STATUS_EMOJIS[meeting.status]} #${meeting.id}: ${meeting.title.slice(0, 50)}${recurring}`,
      value: `🕐 ${timeText}${meeting.location ? ` • 📍 ${meeting.location.slice(0, 20)}` : ''}`,
      inline: false
    };
  });

  embed.addFields(fields);
  embed.setFooter({ text: `Showing ${meetings.length} meeting(s)` });

  return embed;
}

function createCalendarEmbed(events, startDate, endDate) {
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`📅 Calendar: ${format(startDate, 'MMM d')} - ${format(endDate, 'MMM d, yyyy')}`)
    .setTimestamp();

  if (events.length === 0) {
    embed.setDescription('No meetings or tasks scheduled for this period.');
    return embed;
  }

  // Group by date
  const byDate = {};
  events.forEach(event => {
    const date = format(new Date(event.datetime), 'yyyy-MM-dd');
    if (!byDate[date]) byDate[date] = [];
    byDate[date].push(event);
  });

  const fields = Object.entries(byDate).slice(0, 10).map(([date, dayEvents]) => {
    const dateObj = new Date(date);
    const dateLabel = isToday(dateObj) 
      ? '**TODAY**'
      : isTomorrow(dateObj)
        ? '**TOMORROW**'
        : format(dateObj, 'EEEE, MMM d');
    
    const eventList = dayEvents.slice(0, 5).map(e => {
      if (e.type === 'meeting') {
        const time = format(new Date(e.datetime), 'h:mm a');
        return `📅 ${time} • ${e.title.slice(0, 40)}`;
      } else {
        const urgencyEmoji = URGENCY_EMOJIS[e.urgency] || '🔵';
        return `${urgencyEmoji} Task: ${e.title.slice(0, 40)}`;
      }
    }).join('\n');
    
    return {
      name: dateLabel,
      value: eventList || 'No events',
      inline: false
    };
  });

  embed.addFields(fields);
  embed.setFooter({ text: `${events.length} total event(s)` });

  return embed;
}

function createMeetingReminderEmbed(meeting) {
  const start = new Date(meeting.start_time);
  
  return new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`⏰ Meeting Reminder: "${meeting.title}"`)
    .setDescription(`Your meeting starts in **15 minutes**!`)
    .addFields(
      { 
        name: '🕐 Time', 
        value: format(start, 'h:mm a'), 
        inline: true 
      },
      { 
        name: '📅 Date', 
        value: format(start, 'EEEE, MMM d'), 
        inline: true 
      }
    )
    .setFooter({ text: `Meeting ID: #${meeting.id}` })
    .setTimestamp();
}

function createMeetingNotesEmbed(meeting, notes) {
  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle(`📝 Meeting Notes: "${meeting.title.slice(0, 40)}"`)
    .setFooter({ text: `Meeting #${meeting.id}` })
    .setTimestamp();

  if (notes.length === 0) {
    embed.setDescription('No notes yet. Use `/meetingnote add` to add notes!');
    return embed;
  }

  // Group by type
  const decisions = notes.filter(n => n.note_type === 'decision');
  const actions = notes.filter(n => n.note_type === 'action_item');
  const general = notes.filter(n => n.note_type === 'note');

  if (decisions.length > 0) {
    const decisionText = decisions.map((n, i) => 
      `${i + 1}. ${n.content.slice(0, 200)}`
    ).join('\n');
    embed.addFields({ name: '✅ Decisions', value: decisionText.slice(0, 1024) });
  }

  if (actions.length > 0) {
    const actionText = actions.map((n, i) => {
      const assigned = n.task_id ? ' → Task created' : '';
      return `${i + 1}. ${n.content.slice(0, 150)}${assigned}`;
    }).join('\n');
    embed.addFields({ name: '⚡ Action Items', value: actionText.slice(0, 1024) });
  }

  if (general.length > 0) {
    const noteText = general.map((n, i) => {
      const timeAgo = formatDistanceToNow(new Date(n.created_at), { addSuffix: true });
      return `**${n.content.slice(0, 150)}**\n_by <@${n.user_id}> ${timeAgo}_`;
    }).join('\n\n');
    embed.addFields({ name: '📝 Notes', value: noteText.slice(0, 1024) });
  }

  return embed;
}

// ==================== HELP EMBEDS ====================

function createHelpEmbed() {
  return new EmbedBuilder()
    .setTitle('🤖 Ori Task Bot - Help Guide')
    .setDescription('Your personal task management assistant with WhatsApp integration!\n\n**Select a category below for detailed help:**')
    .setColor(0x8b5cf6)
    .setThumbnail('https://cdn.discordapp.com/emojis/1105649161012359269.png')
    .addFields(
      {
        name: '📋 **Tasks**',
        value: '`/help category:Tasks`\nCreate, assign, and track tasks with dependencies',
        inline: true
      },
      {
        name: '📅 **Meetings**',
        value: '`/help category:Meetings`\nSchedule meetings, RSVP, and take notes',
        inline: true
      },
      {
        name: '⏱️ **Time Tracking**',
        value: '`/help category:Time-Tracking`\nTrack time spent on tasks',
        inline: true
      },
      {
        name: '📱 **WhatsApp**',
        value: '`/help category:WhatsApp`\nGet alerts on WhatsApp',
        inline: true
      },
      {
        name: '🏆 **Stats & Gamification**',
        value: '`/help category:Stats`\nXP, levels, and leaderboards',
        inline: true
      },
      {
        name: '📊 **Other**',
        value: '`/dashboard` - Team dashboard\n`/calendar` - View schedule\n`/stats` - Your stats\n`/leaderboard` - Top performers',
        inline: true
      }
    )
    .addFields({
      name: '💡 **Quick Start**',
      value: '1. Create a task: `/task create title:My Task urgency:High`\n2. Set up WhatsApp: `/whatsapp status`\n3. Check your tasks: `/task list filter:mine`\n4. View dashboard: `/dashboard`'
    })
    .setFooter({ text: '💜 Ori Task Bot - Made with love by Ori' })
    .setTimestamp();
}

function createCategoryHelpEmbed(category) {
  const embeds = {
    tasks: new EmbedBuilder()
      .setTitle('📋 Task Commands')
      .setDescription('Complete task management with dependencies and checklists')
      .setColor(0x3b82f6)
      .addFields(
        { name: 'Create & Manage', value: '`/task create` - New task with title, urgency, assignee, deadline\n`/task view` - View task details\n`/task list` - List tasks (filter by status/urgency)\n`/task update` - Modify task details\n`/task complete` - Mark as done (+XP!)\n`/task delete` - Remove task' },
        { name: 'Checklists', value: '`/checklist add` - Add sub-task item\n`/checklist toggle` - Complete/uncomplete item\n`/checklist remove` - Delete item' },
        { name: 'Dependencies', value: '`/dependency add` - Block task until another completes\n`/dependency remove` - Remove blocker\n`/dependency view` - See dependencies' },
        { name: 'Comments & Activity', value: '`/comment add` - Add comment to task\n`/comment list` - View comments\n`/activity` - View task history' },
        { name: 'Templates', value: '`/template create` - Save task as template\n`/template list` - View templates\n`/template use` - Create from template' }
      ),
    
    meetings: new EmbedBuilder()
      .setTitle('📅 Meeting Commands')
      .setDescription('Schedule meetings and track outcomes')
      .setColor(0x22c55e)
      .addFields(
        { name: 'Create & Manage', value: '`/meeting create` - Schedule with title, time, duration\n`/meeting view` - View meeting details\n`/meeting list` - Upcoming meetings\n`/meeting cancel` - Cancel meeting' },
        { name: 'Participants', value: '`/participant add` - Add attendee\n`/participant remove` - Remove attendee\n`/rsvp` - Accept/decline invitation' },
        { name: 'Notes & Actions', value: '`/meetingnote add` - General note\n`/meetingnote decision` - Log a decision\n`/meetingnote action` - Create action item\n`/meetingnote list` - View all notes' },
        { name: 'Calendar', value: '`/calendar` - View tasks & meetings calendar' }
      ),
    
    timetrack: new EmbedBuilder()
      .setTitle('⏱️ Time Tracking Commands')
      .setDescription('Track time spent on tasks')
      .setColor(0xf59e0b)
      .addFields(
        { name: 'Track Time', value: '`/timetrack start` - Start timer for task\n`/timetrack stop` - Stop and log time\n`/timetrack status` - Check current tracking\n`/timetrack report` - View task time report\n`/timetrack userreport` - View user\'s time (admin)' }
      ),
    
    whatsapp: new EmbedBuilder()
      .setTitle('📱 WhatsApp Integration')
      .setDescription('Get task and meeting alerts on WhatsApp')
      .setColor(0x25d366)
      .addFields(
        { name: 'Setup', value: '`/whatsapp status` - Check configuration\n`/whatsapp set` - Set WhatsApp group ID\n`/whatsapp disable` - Turn off WhatsApp alerts' },
        { name: 'Alerts You Get', value: '• Task reminders (urgent/deadline)\n• Meeting reminders (15 min before)\n• Task assignments\n• Blocked task unblocked' },
        { name: 'Setup Instructions', value: '1. Join our WhatsApp group\n2. Get the group ID from admin\n3. Use `/whatsapp set group_id:XXXXX`' }
      ),
    
    stats: new EmbedBuilder()
      .setTitle('🏆 Stats & Gamification')
      .setDescription('XP, levels, streaks, and leaderboards')
      .setColor(0xeab308)
      .addFields(
        { name: 'Your Progress', value: '`/stats` - View your XP, level, streak\n`/leaderboard` - Server rankings\n`/alerts set` - Set reminder frequency\n`/alerts disable` - Turn off alerts\n`/alerts status` - Check settings' },
        { name: 'XP System', value: '• Create task: +5 XP\n• Complete low urgency: +10 XP\n• Complete medium: +20 XP\n• Complete high: +35 XP\n• Complete critical: +50 XP\n• Level up rewards incoming!' },
        { name: 'Dashboard', value: '`/dashboard` - Team overview with stats' }
      )
  };
  
  return embeds[category] || createHelpEmbed();
}

// ==================== UTILITY EMBEDS ====================

function createSuccessEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(0x22c55e)
    .setTitle(`✅ ${title}`)
    .setDescription(description || null)
    .setTimestamp();
}

function createErrorEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(0xef4444)
    .setTitle(`❌ ${title}`)
    .setDescription(description || null)
    .setTimestamp();
}

function createInfoEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(0x3b82f6)
    .setTitle(`ℹ️ ${title}`)
    .setDescription(description || null)
    .setTimestamp();
}

function createWarningEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`⚠️ ${title}`)
    .setDescription(description || null)
    .setTimestamp();
}

function createTaskCreatedEmbed(task, xpGained, levelUp) {
  const embed = new EmbedBuilder()
    .setColor(0x22c55e)
    .setTitle('🎉 Task Created!')
    .addFields(
      { name: '📝 Title', value: task.title, inline: false },
      { name: '🚨 Urgency', value: `${URGENCY_EMOJIS[task.urgency]} ${task.urgency.toUpperCase()}`, inline: true },
      { name: '📊 Status', value: `${STATUS_EMOJIS[task.status]} ${task.status.toUpperCase()}`, inline: true }
    )
    .setFooter({ text: `Task ID: #${task.id} • +${xpGained} XP` })
    .setTimestamp();

  if (task.description) {
    embed.setDescription(task.description);
  }
  if (task.assigned_to) {
    const ids = task.assigned_to.split(',').map(id => `<@${id.trim()}>`).join(', ');
    embed.addFields({ name: task.assigned_to.includes(',') ? '👥 Assigned To' : '👤 Assigned To', value: ids, inline: true });
  }
  if (task.deadline) {
    embed.addFields({ name: '📅 Deadline', value: formatDeadline(task.deadline), inline: true });
  }
  if (levelUp && levelUp.leveledUp) {
    embed.addFields({ name: '🆙 LEVEL UP!', value: `You are now **Level ${levelUp.newLevel}**!`, inline: false });
  }

  return embed;
}

function createTaskCompletedEmbed(task, xpGained, levelUp) {
  const embed = new EmbedBuilder()
    .setColor(0x22c55e)
    .setTitle('🎉 Task Completed!')
    .setDescription(`**${task.title}** has been marked as done.`)
    .addFields(
      { name: '✨ XP Earned', value: `+${xpGained} XP`, inline: true },
      { name: '🚨 Urgency', value: `${URGENCY_EMOJIS[task.urgency]} ${task.urgency.toUpperCase()}`, inline: true }
    )
    .setFooter({ text: `Task ID: #${task.id}` })
    .setTimestamp();

  if (task.assigned_to) {
    const ids = task.assigned_to.split(',').map(id => `<@${id.trim()}>`).join(', ');
    embed.addFields({ name: '👤 Completed By', value: ids, inline: true });
  }
  if (levelUp && levelUp.leveledUp) {
    embed.addFields({ name: '🆙 LEVEL UP!', value: `You are now **Level ${levelUp.newLevel}**!`, inline: false });
  }

  return embed;
}

function createAssignmentNotificationEmbed(task, assignedByUserId) {
  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle('📬 New Task Assigned to You')
    .setDescription(`**${task.title}**`)
    .addFields(
      { name: '🚨 Urgency', value: `${URGENCY_EMOJIS[task.urgency]} ${task.urgency.toUpperCase()}`, inline: true },
      { name: '📊 Status', value: `${STATUS_EMOJIS[task.status]} ${task.status.toUpperCase()}`, inline: true },
      { name: '👤 Assigned By', value: `<@${assignedByUserId}>`, inline: true }
    )
    .setFooter({ text: `Task ID: #${task.id}` })
    .setTimestamp();

  if (task.description) {
    embed.addFields({ name: '📝 Description', value: task.description.slice(0, 256) });
  }
  if (task.deadline) {
    embed.addFields({ name: '📅 Deadline', value: formatDeadline(task.deadline), inline: true });
  }
  return embed;
}

function createDeadlineReminderEmbed(task) {
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle('⏰ Task Due Tomorrow!')
    .setDescription(`Your task **"${task.title}"** is due **tomorrow**. Make sure to wrap it up!`)
    .addFields(
      { name: '🚨 Urgency', value: `${URGENCY_EMOJIS[task.urgency]} ${task.urgency.toUpperCase()}`, inline: true },
      { name: '📅 Deadline', value: formatDeadline(task.deadline), inline: true }
    )
    .setFooter({ text: `Task ID: #${task.id} • Use /task complete id:${task.id} when done` })
    .setTimestamp();

  if (task.description) {
    embed.addFields({ name: '📝 Description', value: task.description.slice(0, 256) });
  }
  return embed;
}

function createDeadlineServerReminderEmbed(task) {
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle('⏰ Task Due Tomorrow!')
    .setDescription(`Task **"${task.title}"** assigned to ${task.assigned_to.split(',').map(id => `<@${id.trim()}>`).join(', ')} is due **tomorrow**.`)
    .addFields(
      { name: '🚨 Urgency', value: `${URGENCY_EMOJIS[task.urgency]} ${task.urgency.toUpperCase()}`, inline: true },
      { name: '📅 Deadline', value: formatDeadline(task.deadline), inline: true },
      { name: '📊 Status', value: `${STATUS_EMOJIS[task.status]} ${task.status.toUpperCase()}`, inline: true }
    )
    .setFooter({ text: `Task ID: #${task.id}` })
    .setTimestamp();

  return embed;
}

// Interactive flow embeds

function createUrgencySelectEmbed() {
  return new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle('🚨 Select Urgency')
    .setDescription('How urgent is this task? Choose a priority level below.')
    .addFields(
      { name: '🟢 Low', value: 'Nice to have, no rush', inline: true },
      { name: '🔵 Medium', value: 'Normal priority', inline: true },
      { name: '\u200b', value: '\u200b', inline: true },
      { name: '🟠 High', value: 'Important, do soon', inline: true },
      { name: '🔴 Critical', value: 'Drop everything!', inline: true },
      { name: '\u200b', value: '\u200b', inline: true }
    );
}

function createAssignSelectEmbed() {
  return new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle('👤 Assign Task')
    .setDescription('Select a team member to assign this task to, or skip to leave it unassigned.');
}

function createDeadlineSelectEmbed() {
  return new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle('📅 Set Deadline')
    .setDescription('Choose a deadline for this task, or skip if there\'s no due date.');
}

// Meeting invitation DM embed
function createMeetingInvitationEmbed(meeting, organizer) {
  const embed = new EmbedBuilder()
    .setColor(0x10b981)
    .setTitle('📅 You\'ve Been Invited to a Meeting!')
    .setDescription(`**${meeting.title}**\n\n📅 **Time:** ${new Date(meeting.start_time).toLocaleString()}\n👤 **Organized by:** <@${organizer}>\n\n${meeting.description ? `📋 **Details:**\n${meeting.description}` : 'No additional details provided.'}`)
    .setFooter({ text: `Meeting ID: ${meeting.id}` })
    .setTimestamp();
  return embed;
}

module.exports = {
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
  formatDeadline,
  formatDuration,
  URGENCY_COLORS,
  URGENCY_EMOJIS,
  STATUS_EMOJIS,
  // Meeting exports
  createMeetingEmbed,
  createMeetingListEmbed,
  createCalendarEmbed,
  createMeetingReminderEmbed,
  createMeetingNotesEmbed,
  RSVP_EMOJIS,
  // Help exports
  createHelpEmbed,
  createCategoryHelpEmbed,
  // Utility embeds
  createSuccessEmbed,
  createErrorEmbed,
  createInfoEmbed,
  createWarningEmbed,
  // Interactive flow embeds
  createTaskCreatedEmbed,
  createTaskCompletedEmbed,
  createUrgencySelectEmbed,
  createAssignSelectEmbed,
  createDeadlineSelectEmbed,
  // Notification embeds
  createAssignmentNotificationEmbed,
  createDeadlineReminderEmbed,
  createDeadlineServerReminderEmbed,
  createMeetingInvitationEmbed
};
