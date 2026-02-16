const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const commands = [
  // Task commands
  new SlashCommandBuilder()
    .setName('task')
    .setDescription('Task management commands')
    .addSubcommand(sub =>
      sub
        .setName('create')
        .setDescription('Create a new task')
        .addStringOption(opt =>
          opt.setName('title').setDescription('Task title (leave empty for interactive mode)').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('description').setDescription('Task description').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('urgency')
            .setDescription('Task urgency')
            .setRequired(false)
            .addChoices(
              { name: '🔴 Critical', value: 'critical' },
              { name: '🟠 High', value: 'high' },
              { name: '🔵 Medium', value: 'medium' },
              { name: '🟢 Low', value: 'low' }
            )
        )
        .addUserOption(opt =>
          opt.setName('assign').setDescription('Assign to user').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('deadline')
            .setDescription('Deadline (e.g., "2024-12-25" or "3 days")')
            .setRequired(false)
        )
        .addIntegerOption(opt =>
          opt.setName('estimated_hours')
            .setDescription('Estimated hours to complete')
            .setRequired(false)
            .setMinValue(1)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('view')
        .setDescription('View a specific task')
        .addIntegerOption(opt =>
          opt.setName('id').setDescription('Task ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('list')
        .setDescription('List all tasks')
        .addStringOption(opt =>
          opt.setName('filter')
            .setDescription('Filter by status')
            .setRequired(false)
            .addChoices(
              { name: '⏳ Pending', value: 'pending' },
              { name: '🔄 In Progress', value: 'in-progress' },
              { name: '✅ Completed', value: 'completed' },
              { name: '🚨 My Tasks', value: 'mine' },
              { name: '⛔ Blocked', value: 'blocked' }
            )
        )
        .addStringOption(opt =>
          opt.setName('urgency')
            .setDescription('Filter by urgency')
            .setRequired(false)
            .addChoices(
              { name: '🔴 Critical', value: 'critical' },
              { name: '🟠 High', value: 'high' },
              { name: '🔵 Medium', value: 'medium' },
              { name: '🟢 Low', value: 'low' }
            )
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('update')
        .setDescription('Update a task')
        .addIntegerOption(opt =>
          opt.setName('id').setDescription('Task ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('title').setDescription('New title').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('description').setDescription('New description').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('status')
            .setDescription('New status')
            .setRequired(false)
            .addChoices(
              { name: '⏳ Pending', value: 'pending' },
              { name: '🔄 In Progress', value: 'in-progress' },
              { name: '✅ Completed', value: 'completed' }
            )
        )
        .addUserOption(opt =>
          opt.setName('assign').setDescription('Reassign to user').setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('complete')
        .setDescription('Mark a task as complete')
        .addIntegerOption(opt =>
          opt.setName('id').setDescription('Task ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('delete')
        .setDescription('Delete a task')
        .addIntegerOption(opt =>
          opt.setName('id').setDescription('Task ID').setRequired(true)
        )
    ),

  // Checklist commands
  new SlashCommandBuilder()
    .setName('checklist')
    .setDescription('Manage task checklists')
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Add item to checklist')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Task ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('item').setDescription('Checklist item').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('toggle')
        .setDescription('Toggle checklist item')
        .addIntegerOption(opt =>
          opt.setName('item_id').setDescription('Checklist item ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('remove')
        .setDescription('Remove checklist item')
        .addIntegerOption(opt =>
          opt.setName('item_id').setDescription('Checklist item ID').setRequired(true)
        )
    ),

  // Alert settings
  new SlashCommandBuilder()
    .setName('alerts')
    .setDescription('Configure task alerts')
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Set urgent task alert interval')
        .addIntegerOption(opt =>
          opt.setName('hours')
            .setDescription('Hours between urgent task alerts')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(72)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('disable')
        .setDescription('Disable task alerts')
    )
    .addSubcommand(sub =>
      sub
        .setName('status')
        .setDescription('View your alert settings')
    ),

  // WhatsApp Integration
  new SlashCommandBuilder()
    .setName('whatsapp')
    .setDescription('Configure WhatsApp integration for meeting reminders')
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Set WhatsApp group ID for meeting reminders')
        .addStringOption(opt =>
          opt.setName('group_id').setDescription('WhatsApp group ID (e.g., 123456789@g.us)').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('disable')
        .setDescription('Disable WhatsApp reminders')
    )
    .addSubcommand(sub =>
      sub
        .setName('status')
        .setDescription('Check WhatsApp integration status')
    ),

  // Dashboard
  new SlashCommandBuilder()
    .setName('dashboard')
    .setDescription('View task dashboard'),

  // My tasks
  new SlashCommandBuilder()
    .setName('mytasks')
    .setDescription('View your assigned tasks'),

  // ==================== NEW COMMANDS ====================

  // Task dependencies
  new SlashCommandBuilder()
    .setName('dependency')
    .setDescription('Manage task dependencies (blockers)')
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Add a dependency - task cannot be completed until dependency is done')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Task that is blocked').setRequired(true)
        )
        .addIntegerOption(opt =>
          opt.setName('depends_on').setDescription('Task that must be completed first').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('remove')
        .setDescription('Remove a dependency')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Blocked task ID').setRequired(true)
        )
        .addIntegerOption(opt =>
          opt.setName('depends_on').setDescription('Dependency task ID to remove').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('view')
        .setDescription('View dependencies for a task')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Task ID').setRequired(true)
        )
    ),

  // Task comments
  new SlashCommandBuilder()
    .setName('comment')
    .setDescription('Manage task comments')
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Add a comment to a task')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Task ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('content').setDescription('Comment content').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('list')
        .setDescription('List comments on a task')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Task ID').setRequired(true)
        )
    ),

  // Activity log
  new SlashCommandBuilder()
    .setName('activity')
    .setDescription('View task activity history')
    .addIntegerOption(opt =>
      opt.setName('task_id').setDescription('Task ID').setRequired(true)
    ),

  // Gamification - Stats
  new SlashCommandBuilder()
    .setName('stats')
    .setDescription('View your productivity stats and level')
    .addUserOption(opt =>
      opt.setName('user').setDescription('View stats for another user').setRequired(false)
    ),

  // Leaderboard
  new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('View the server productivity leaderboard')
    .addStringOption(opt =>
      opt.setName('type')
        .setDescription('Leaderboard type')
        .setRequired(false)
        .addChoices(
          { name: '🏆 XP Ranking', value: 'xp' },
          { name: '✅ Tasks Completed', value: 'tasks' },
          { name: '🔥 Current Streak', value: 'streak' }
        )
    ),

  // Time tracking
  new SlashCommandBuilder()
    .setName('timetrack')
    .setDescription('Track time spent on tasks')
    .addSubcommand(sub =>
      sub
        .setName('start')
        .setDescription('Start tracking time on a task')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Task ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('stop')
        .setDescription('Stop tracking time')
    )
    .addSubcommand(sub =>
      sub
        .setName('status')
        .setDescription('Check current time tracking status')
    )
    .addSubcommand(sub =>
      sub
        .setName('report')
        .setDescription('View time report for a task')
        .addIntegerOption(opt =>
          opt.setName('task_id').setDescription('Task ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('myreport')
        .setDescription('View your time tracking report')
        .addStringOption(opt =>
          opt.setName('period')
            .setDescription('Time period')
            .setRequired(false)
            .addChoices(
              { name: '📅 Today', value: '1' },
              { name: '📅 Last 7 days', value: '7' },
              { name: '📅 Last 30 days', value: '30' }
            )
        )
    ),

  // Task templates
  new SlashCommandBuilder()
    .setName('template')
    .setDescription('Manage task templates')
    .addSubcommand(sub =>
      sub
        .setName('create')
        .setDescription('Create a new task template')
        .addStringOption(opt =>
          opt.setName('name').setDescription('Template name').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('title').setDescription('Default task title').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('description').setDescription('Default description').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('urgency')
            .setDescription('Default urgency')
            .setRequired(false)
            .addChoices(
              { name: '🔴 Critical', value: 'critical' },
              { name: '🟠 High', value: 'high' },
              { name: '🔵 Medium', value: 'medium' },
              { name: '🟢 Low', value: 'low' }
            )
        )
        .addStringOption(opt =>
          opt.setName('checklist')
            .setDescription('Checklist items (comma-separated)')
            .setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('list')
        .setDescription('List all templates')
    )
    .addSubcommand(sub =>
      sub
        .setName('use')
        .setDescription('Create a task from a template')
        .addIntegerOption(opt =>
          opt.setName('template_id').setDescription('Template ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('title').setDescription('Override the task title').setRequired(false)
        )
        .addUserOption(opt =>
          opt.setName('assign').setDescription('Assign to user').setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('delete')
        .setDescription('Delete a template')
        .addIntegerOption(opt =>
          opt.setName('template_id').setDescription('Template ID').setRequired(true)
        )
    ),

  // ==================== MEETING COMMANDS ====================

  // Meeting scheduling
  new SlashCommandBuilder()
    .setName('meeting')
    .setDescription('Schedule and manage meetings')
    .addSubcommand(sub =>
      sub
        .setName('create')
        .setDescription('Schedule a new meeting (interactive mode)')
        .addStringOption(opt =>
          opt.setName('title').setDescription('Meeting title (leave empty for interactive mode)').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('time')
            .setDescription('Meeting time (e.g., "2024-12-25 14:30" or "tomorrow 10am")')
            .setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('duration')
            .setDescription('Duration (e.g., "30m", "1h", "90m")')
            .setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('description').setDescription('Meeting description').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('agenda').setDescription('Meeting agenda').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('location').setDescription('Physical location or "voice" for voice channel').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('url').setDescription('Meeting URL (Zoom, Google Meet, etc.)').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('recurring')
            .setDescription('Recurring schedule')
            .setRequired(false)
            .addChoices(
              { name: '📅 Daily', value: 'daily' },
              { name: '📅 Weekly', value: 'weekly' },
              { name: '📅 Bi-weekly', value: 'biweekly' },
              { name: '📅 Monthly', value: 'monthly' }
            )
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('view')
        .setDescription('View a meeting')
        .addIntegerOption(opt =>
          opt.setName('id').setDescription('Meeting ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('list')
        .setDescription('List upcoming meetings')
        .addStringOption(opt =>
          opt.setName('filter')
            .setDescription('Filter meetings')
            .setRequired(false)
            .addChoices(
              { name: '📅 All upcoming', value: 'upcoming' },
              { name: '👤 My meetings', value: 'mine' },
              { name: '📆 Today', value: 'today' },
              { name: '📆 This week', value: 'week' }
            )
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('update')
        .setDescription('Update a meeting')
        .addIntegerOption(opt =>
          opt.setName('id').setDescription('Meeting ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('title').setDescription('New title').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('time').setDescription('New time').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('description').setDescription('New description').setRequired(false)
        )
        .addStringOption(opt =>
          opt.setName('agenda').setDescription('New agenda').setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('cancel')
        .setDescription('Cancel a meeting')
        .addIntegerOption(opt =>
          opt.setName('id').setDescription('Meeting ID').setRequired(true)
        )
    ),

  // Meeting participants
  new SlashCommandBuilder()
    .setName('participant')
    .setDescription('Manage meeting participants')
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Add a participant to a meeting')
        .addIntegerOption(opt =>
          opt.setName('meeting_id').setDescription('Meeting ID').setRequired(true)
        )
        .addUserOption(opt =>
          opt.setName('user').setDescription('User to add').setRequired(true)
        )
        .addBooleanOption(opt =>
          opt.setName('required').setDescription('Is attendance required?').setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('remove')
        .setDescription('Remove a participant from a meeting')
        .addIntegerOption(opt =>
          opt.setName('meeting_id').setDescription('Meeting ID').setRequired(true)
        )
        .addUserOption(opt =>
          opt.setName('user').setDescription('User to remove').setRequired(true)
        )
    ),

  // RSVP system
  new SlashCommandBuilder()
    .setName('rsvp')
    .setDescription('Respond to meeting invitations')
    .addIntegerOption(opt =>
      opt.setName('meeting_id').setDescription('Meeting ID').setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('response')
        .setDescription('Your response')
        .setRequired(true)
        .addChoices(
          { name: '✅ Accept', value: 'accepted' },
          { name: '❌ Decline', value: 'declined' },
          { name: '❓ Tentative', value: 'tentative' }
        )
    ),

  // Meeting notes
  new SlashCommandBuilder()
    .setName('meetingnote')
    .setDescription('Manage meeting notes')
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Add a note to a meeting')
        .addIntegerOption(opt =>
          opt.setName('meeting_id').setDescription('Meeting ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('content').setDescription('Note content').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('decision')
        .setDescription('Log a decision from a meeting')
        .addIntegerOption(opt =>
          opt.setName('meeting_id').setDescription('Meeting ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('content').setDescription('Decision made').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('action')
        .setDescription('Create an action item from a meeting')
        .addIntegerOption(opt =>
          opt.setName('meeting_id').setDescription('Meeting ID').setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('content').setDescription('Action item').setRequired(true)
        )
        .addUserOption(opt =>
          opt.setName('assign').setDescription('Assign to user').setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('list')
        .setDescription('List notes from a meeting')
        .addIntegerOption(opt =>
          opt.setName('meeting_id').setDescription('Meeting ID').setRequired(true)
        )
    ),

  // Calendar view
  new SlashCommandBuilder()
    .setName('calendar')
    .setDescription('View calendar of meetings and tasks')
    .addStringOption(opt =>
      opt.setName('period')
        .setDescription('Time period to view')
        .setRequired(false)
        .addChoices(
          { name: '📅 Today', value: 'today' },
          { name: '📅 This week', value: 'week' },
          { name: '📅 This month', value: 'month' },
          { name: '📅 Next 7 days', value: '7days' },
          { name: '📅 Next 30 days', value: '30days' }
        )
    ),

  // Help command
  new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show bot commands and documentation')
    .addStringOption(opt =>
      opt.setName('category')
        .setDescription('Help category')
        .setRequired(false)
        .addChoices(
          { name: '📋 Tasks', value: 'tasks' },
          { name: '📅 Meetings', value: 'meetings' },
          { name: '⏱️ Time Tracking', value: 'timetrack' },
          { name: '📱 WhatsApp', value: 'whatsapp' },
          { name: '🏆 Stats & Gamification', value: 'stats' }
        )
    ),

  // Availability system
  new SlashCommandBuilder()
    .setName('availability')
    .setDescription('Manage your weekly availability')
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Set your availability for this week (interactive mode)')
        .addStringOption(opt =>
          opt.setName('data')
            .setDescription('For AI/bot use: JSON availability data')
            .setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('view')
        .setDescription('View your or someone else\'s availability')
        .addUserOption(opt =>
          opt.setName('user').setDescription('User to view (defaults to yourself)').setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('team')
        .setDescription('View the entire team\'s availability')
    )
    .addSubcommand(sub =>
      sub
        .setName('clear')
        .setDescription('Clear your availability for this week')
    )
];

module.exports = commands;
