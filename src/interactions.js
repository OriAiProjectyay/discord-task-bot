const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  UserSelectMenuBuilder,
  StringSelectMenuBuilder
} = require('discord.js');

const {
  createTaskEmbed,
  createUrgencySelectEmbed,
  createAssignSelectEmbed,
  createSuccessEmbed,
  createErrorEmbed,
  createTaskCreatedEmbed
} = require('./embeds');

// In-memory session store for interactive flows
const sessions = new Map();

const SESSION_TIMEOUT = 5 * 60 * 1000; // 5 minutes

function cleanupSession(userId) {
  sessions.delete(userId);
}

function getSession(userId) {
  const session = sessions.get(userId);
  if (!session) return null;
  if (Date.now() - session.createdAt > SESSION_TIMEOUT) {
    sessions.delete(userId);
    return null;
  }
  return session;
}

// Step 1: Show the task creation modal
function showTaskCreateModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('task_create_modal')
    .setTitle('Create New Task');

  const titleInput = new TextInputBuilder()
    .setCustomId('task_title')
    .setLabel('Task Title')
    .setPlaceholder('What needs to be done?')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(200);

  const descInput = new TextInputBuilder()
    .setCustomId('task_description')
    .setLabel('Description (optional)')
    .setPlaceholder('Add more details about this task...')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setMaxLength(1000);

  const deadlineInput = new TextInputBuilder()
    .setCustomId('task_deadline')
    .setLabel('Deadline (optional)')
    .setPlaceholder('e.g. "3 days", "1 week", "2026-03-01"')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(50);

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(descInput),
    new ActionRowBuilder().addComponents(deadlineInput)
  );

  return interaction.showModal(modal);
}

// Step 2: After modal submit -> show urgency selection
async function handleTaskModalSubmit(interaction) {
  const title = interaction.fields.getTextInputValue('task_title');
  const description = interaction.fields.getTextInputValue('task_description') || null;
  const deadline = interaction.fields.getTextInputValue('task_deadline') || null;

  sessions.set(interaction.user.id, {
    step: 'urgency',
    createdAt: Date.now(),
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    data: { title, description, deadline }
  });

  const embed = createUrgencySelectEmbed();
  embed.addFields({ name: '\u200b', value: `**Task:** ${title}`, inline: false });

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('urgency_low')
      .setLabel('Low')
      .setEmoji('\uD83D\uDFE2')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('urgency_medium')
      .setLabel('Medium')
      .setEmoji('\uD83D\uDD35')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('urgency_high')
      .setLabel('High')
      .setEmoji('\uD83D\uDFE0')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('urgency_critical')
      .setLabel('Critical')
      .setEmoji('\uD83D\uDD34')
      .setStyle(ButtonStyle.Danger)
  );

  await interaction.reply({
    embeds: [embed],
    components: [buttons],
    ephemeral: true
  });
}

// Step 3: After urgency selected -> show assign user menu
async function handleUrgencySelect(interaction, urgency) {
  // Defer immediately to prevent timeout
  await interaction.deferUpdate();

  const session = getSession(interaction.user.id);
  if (!session || session.step !== 'urgency') {
    return interaction.editReply({
      embeds: [createErrorEmbed('Session Expired', 'Please start again with `/task create`.')],
      components: []
    });
  }

  session.data.urgency = urgency;
  session.step = 'assign';
  sessions.set(interaction.user.id, session);

  const embed = createAssignSelectEmbed();
  embed.addFields(
    { name: '\u200b', value: `**Task:** ${session.data.title}\n**Urgency:** ${urgency.toUpperCase()}`, inline: false },
    { name: '\u200b', value: 'Select **one or more** team members below, or skip to leave unassigned.', inline: false }
  );

  const userSelect = new ActionRowBuilder().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId('task_assign_user')
      .setPlaceholder('Click to assign people (multi-select)...')
      .setMinValues(1)
      .setMaxValues(25)
  );

  const skipButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('task_skip_assign')
      .setLabel('Skip — No Assignment')
      .setStyle(ButtonStyle.Secondary)
  );

  await interaction.editReply({
    embeds: [embed],
    components: [userSelect, skipButton]
  });
}

// Step 4: After user selected or skipped -> create the task
async function handleAssignSelect(interaction, assignedUserIds, db, notifyFn) {
  // Defer immediately to prevent 3-second timeout
  await interaction.deferUpdate();

  const session = getSession(interaction.user.id);
  if (!session || session.step !== 'assign') {
    return interaction.editReply({
      embeds: [createErrorEmbed('Session Expired', 'Please start again with `/task create`.')],
      components: []
    });
  }

  const ids = Array.isArray(assignedUserIds) ? assignedUserIds : (assignedUserIds ? [assignedUserIds] : []);
  const assignedTo = ids.length > 0 ? ids.join(',') : null;

  try {
    const { parseDeadline } = require('./utils');
    let deadline = null;
    if (session.data.deadline) {
      deadline = parseDeadline(session.data.deadline);
    }

    const taskId = await db.createTask({
      guild_id: session.guildId,
      channel_id: session.channelId,
      created_by: interaction.user.id,
      assigned_to: assignedTo,
      title: session.data.title,
      description: session.data.description,
      urgency: session.data.urgency || 'medium',
      deadline,
      estimated_hours: null
    });

    await db.logActivity(taskId, interaction.user.id, 'created', `Task created with ${session.data.urgency} priority`);
    await db.addUserXP(interaction.user.id, session.guildId, 5);

    const task = await db.getTask(taskId);
    const embed = await createTaskEmbed(task, db);
    const createdEmbed = createTaskCreatedEmbed(task, 5, null);

    cleanupSession(interaction.user.id);

    // Update the ephemeral wizard message with confirmation
    await interaction.editReply({
      embeds: [createdEmbed],
      components: []
    });

    // Post the full task card publicly in the channel
    await interaction.followUp({
      embeds: [embed],
      ephemeral: false
    });

    // DM assignees AFTER responding (non-blocking)
    if (notifyFn) notifyFn(task, interaction.user.id).catch(() => {});
  } catch (error) {
    console.error('Error creating task from interactive flow:', error.message);
    cleanupSession(interaction.user.id);
    await interaction.editReply({
      embeds: [createErrorEmbed('Task Creation Failed', 'Something went wrong. Please try again with `/task create`.')],
      components: []
    }).catch(() => {});
  }
}

module.exports = {
  sessions,
  getSession,
  cleanupSession,
  showTaskCreateModal,
  handleTaskModalSubmit,
  handleUrgencySelect,
  handleAssignSelect,
  // Meeting wizard
  showMeetingCreateModal,
  handleMeetingModalSubmit,
  handleMeetingParticipantSelect,
  // Availability wizard
  showAvailabilityModal,
  handleAvailabilityDaySelect,
  handleAvailabilityTimeInput
};

// ==================== MEETING CREATION WIZARD ====================

// Step 1: Show meeting creation modal
function showMeetingCreateModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('meeting_create_modal')
    .setTitle('Schedule New Meeting');

  const titleInput = new TextInputBuilder()
    .setCustomId('meeting_title')
    .setLabel('Meeting Title')
    .setPlaceholder('What is this meeting about?')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(200);

  const timeInput = new TextInputBuilder()
    .setCustomId('meeting_time')
    .setLabel('Meeting Time')
    .setPlaceholder('e.g. "tomorrow 2pm", "2026-02-20 14:00"')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  const durationInput = new TextInputBuilder()
    .setCustomId('meeting_duration')
    .setLabel('Duration (optional)')
    .setPlaceholder('e.g. "30m", "1h", "90m" (default: 1h)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(20);

  const descInput = new TextInputBuilder()
    .setCustomId('meeting_description')
    .setLabel('Description / Agenda (optional)')
    .setPlaceholder('Meeting details, topics to discuss...')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setMaxLength(1000);

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(timeInput),
    new ActionRowBuilder().addComponents(durationInput),
    new ActionRowBuilder().addComponents(descInput)
  );

  return interaction.showModal(modal);
}

// Step 2: After meeting modal submit -> show participant selection
async function handleMeetingModalSubmit(interaction) {
  const title = interaction.fields.getTextInputValue('meeting_title');
  const time = interaction.fields.getTextInputValue('meeting_time');
  const duration = interaction.fields.getTextInputValue('meeting_duration') || '1h';
  const description = interaction.fields.getTextInputValue('meeting_description') || null;

  sessions.set(interaction.user.id, {
    type: 'meeting',
    step: 'participants',
    createdAt: Date.now(),
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    data: { title, time, duration, description }
  });

  const embed = createInfoEmbed(
    '👥 Select Participants',
    `**Meeting:** ${title}\n**Time:** ${time}\n**Duration:** ${duration}\n\nWho should attend? Select **one or more** people below.`
  );

  const userSelect = new ActionRowBuilder().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId('meeting_participant_select')
      .setPlaceholder('Select participants (multi-select)...')
      .setMinValues(1)
      .setMaxValues(25)
  );

  const skipButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('meeting_skip_participants')
      .setLabel('Skip — Open to All')
      .setStyle(ButtonStyle.Secondary)
  );

  await interaction.reply({
    embeds: [embed],
    components: [userSelect, skipButton],
    ephemeral: true
  });
}

// Step 3: Create meeting with selected participants
async function handleMeetingParticipantSelect(interaction, participantIds, db, client, notifyMeetingParticipants) {
  await interaction.deferUpdate();

  const session = getSession(interaction.user.id);
  if (!session || session.type !== 'meeting' || session.step !== 'participants') {
    return interaction.editReply({
      embeds: [createErrorEmbed('Session Expired', 'Please start again with `/meeting create`.')],
      components: []
    });
  }

  const ids = Array.isArray(participantIds) ? participantIds : (participantIds ? [participantIds] : []);

  try {
    const { parseMeetingTime } = require('./utils');
    const timeData = parseMeetingTime(session.data.time, session.data.duration);
    if (!timeData) {
      cleanupSession(interaction.user.id);
      return interaction.editReply({
        embeds: [createErrorEmbed('Invalid Time', 'Could not parse the meeting time. Try formats like:\n"today 9pm", "tomorrow 2:30pm", "Feb 20 14:00", "in 3 hours"')],
        components: []
      });
    }

    const meetingId = await db.createMeeting({
      guild_id: session.guildId,
      channel_id: session.channelId,
      created_by: interaction.user.id,
      title: session.data.title,
      description: session.data.description,
      start_time: timeData.start_time,
      end_time: timeData.end_time
    });

    // Add participants and automatically set creator as accepted
    for (const userId of ids) {
      await db.addMeetingParticipant(meetingId, userId, true);
    }
    // Set creator's RSVP to accepted
    await db.setRSVP(meetingId, interaction.user.id, 'accepted');

    const meeting = await db.getMeeting(meetingId);
    
    cleanupSession(interaction.user.id);

    // Confirmation embed
    const confirmEmbed = createSuccessEmbed(
      '✅ Meeting Created!',
      `**${meeting.title}**\n📅 ${new Date(meeting.start_time).toLocaleString()}\n⏱️ Duration: ${session.data.duration}\n\n👥 Participants: ${ids.map(id => `<@${id}>`).join(', ') || 'Open to all'}`
    );
    confirmEmbed.setFooter({ text: `Meeting ID: ${meetingId}` });

    await interaction.editReply({
      embeds: [confirmEmbed],
      components: []
    });

    // Post publicly with RSVP buttons
    const publicEmbed = createInfoEmbed(
      '📅 New Meeting Scheduled',
      `**${meeting.title}**\n\n📅 **Time:** ${new Date(meeting.start_time).toLocaleString()}\n⏱️ **Duration:** ${session.data.duration}\n👤 **Organized by:** <@${interaction.user.id}>\n👥 **Invited:** ${ids.map(id => `<@${id}>`).join(', ') || 'Everyone'}\n\n${session.data.description ? `📋 **Details:**\n${session.data.description}` : ''}`
    );
    publicEmbed.setFooter({ text: `Meeting ID: ${meetingId} | Data: {"id":${meetingId},"time":"${meeting.start_time}","participants":[${ids.map(id => `"${id}"`).join(',')}]}` });

    const rsvpButtons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`meeting_rsvp_accept_${meetingId}`)
        .setLabel('Accept')
        .setEmoji('✅')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`meeting_rsvp_decline_${meetingId}`)
        .setLabel('Decline')
        .setEmoji('❌')
        .setStyle(ButtonStyle.Danger)
    );

    const publicMessage = await interaction.followUp({
      content: ids.length > 0 ? ids.map(id => `<@${id}>`).join(' ') : null,
      embeds: [publicEmbed],
      components: [rsvpButtons],
      ephemeral: false
    });

    // Store the message ID so RSVP updates can edit it later
    await db.setMeetingRsvpMessage(meetingId, publicMessage.channelId || session.channelId, publicMessage.id);

    // DM participants (non-blocking)
    if (notifyMeetingParticipants && ids.length > 0) {
      notifyMeetingParticipants(meeting, ids, interaction.user.id, client).catch(() => {});
    }
  } catch (error) {
    console.error('Error creating meeting:', error.message);
    cleanupSession(interaction.user.id);
    await interaction.editReply({
      embeds: [createErrorEmbed('Meeting Creation Failed', 'Something went wrong. Please try again.')],
      components: []
    }).catch(() => {});
  }
}

// ==================== AVAILABILITY WIZARD ====================

// Helper: Get the Monday of current week
function getMondayOfWeek() {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
  const monday = new Date(now.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().split('T')[0]; // YYYY-MM-DD
}

// Step 1: Show day selection for availability
async function showAvailabilityModal(interaction) {
  sessions.set(interaction.user.id, {
    type: 'availability',
    step: 'days',
    createdAt: Date.now(),
    guildId: interaction.guildId,
    data: {
      mon: [],
      tue: [],
      wed: [],
      thu: [],
      fri: [],
      sat: [],
      sun: []
    }
  });

  const embed = createInfoEmbed(
    'Set Your Weekly Availability',
    'Select the days you are available this week. After selecting days, you\'ll set specific time ranges.'
  );

  const daySelect = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('availability_day_select')
      .setPlaceholder('Select days you are available...')
      .setMinValues(1)
      .setMaxValues(7)
      .addOptions(
        { label: 'Monday', value: 'mon', emoji: '📅' },
        { label: 'Tuesday', value: 'tue', emoji: '📅' },
        { label: 'Wednesday', value: 'wed', emoji: '📅' },
        { label: 'Thursday', value: 'thu', emoji: '📅' },
        { label: 'Friday', value: 'fri', emoji: '📅' },
        { label: 'Saturday', value: 'sat', emoji: '📅' },
        { label: 'Sunday', value: 'sun', emoji: '📅' }
      )
  );

  await interaction.reply({
    embeds: [embed],
    components: [daySelect],
    ephemeral: true
  });
}

// Step 2: After day selection -> show time input modal for each day
async function handleAvailabilityDaySelect(interaction, selectedDays) {
  await interaction.deferUpdate();

  const session = getSession(interaction.user.id);
  if (!session || session.type !== 'availability' || session.step !== 'days') {
    return interaction.editReply({
      embeds: [createErrorEmbed('Session Expired', 'Please start again with `/availability set`.')],
      components: []
    });
  }

  session.selectedDays = selectedDays;
  session.currentDayIndex = 0;
  session.step = 'times';
  sessions.set(interaction.user.id, session);

  // Show modal for first day
  const dayName = selectedDays[0];
  const dayLabelMap = {
    mon: 'Monday',
    tue: 'Tuesday',
    wed: 'Wednesday',
    thu: 'Thursday',
    fri: 'Friday',
    sat: 'Saturday',
    sun: 'Sunday'
  };

  const modal = new ModalBuilder()
    .setCustomId(`availability_time_${dayName}`)
    .setTitle(`Set ${dayLabelMap[dayName]} Hours`);

  const timeInput = new TextInputBuilder()
    .setCustomId('time_ranges')
    .setLabel('Available time ranges')
    .setPlaceholder('e.g. "09:00-17:00" or "09:00-12:00, 14:00-18:00"')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  modal.addComponents(new ActionRowBuilder().addComponents(timeInput));

  await interaction.editReply({
    embeds: [createInfoEmbed('Day Selection Saved', 'Opening time entry form...')],
    components: []
  });

  // Small delay then show modal (Discord API limitation)
  setTimeout(() => {
    interaction.followUp({
      content: `Please set your hours for **${dayLabelMap[dayName]}**.`,
      ephemeral: true
    }).then(() => {
      interaction.showModal(modal).catch(() => {});
    });
  }, 500);
}

// Step 3: Process time input for a day, then move to next day or finish
async function handleAvailabilityTimeInput(interaction, day, db) {
  const timeRanges = interaction.fields.getTextInputValue('time_ranges');
  
  const session = getSession(interaction.user.id);
  if (!session || session.type !== 'availability' || session.step !== 'times') {
    return interaction.reply({
      embeds: [createErrorEmbed('Session Expired', 'Please start again with `/availability set`.')],
      ephemeral: true
    });
  }

  // Parse time ranges
  const ranges = timeRanges.split(',').map(r => r.trim()).filter(Boolean);
  const parsed = [];
  for (const range of ranges) {
    const match = range.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
    if (match) {
      parsed.push({ start: match[1], end: match[2] });
    }
  }

  if (parsed.length === 0) {
    return interaction.reply({
      embeds: [createErrorEmbed('Invalid Format', 'Please use format like "09:00-17:00"')],
      ephemeral: true
    });
  }

  session.data[day] = parsed;
  session.currentDayIndex++;

  // Check if more days to process
  if (session.currentDayIndex < session.selectedDays.length) {
    const nextDay = session.selectedDays[session.currentDayIndex];
    const dayLabelMap = {
      mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday',
      fri: 'Friday', sat: 'Saturday', sun: 'Sunday'
    };

    const modal = new ModalBuilder()
      .setCustomId(`availability_time_${nextDay}`)
      .setTitle(`Set ${dayLabelMap[nextDay]} Hours`);

    const timeInput = new TextInputBuilder()
      .setCustomId('time_ranges')
      .setLabel('Available time ranges')
      .setPlaceholder('e.g. "09:00-17:00" or "09:00-12:00, 14:00-18:00"')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(100);

    modal.addComponents(new ActionRowBuilder().addComponents(timeInput));

    await interaction.reply({
      content: `✅ Saved! Now set **${dayLabelMap[nextDay]}** hours...`,
      ephemeral: true
    });

    setTimeout(() => {
      interaction.followUp({ content: `Setting ${dayLabelMap[nextDay]}...`, ephemeral: true }).then(() => {
        interaction.showModal(modal).catch(() => {});
      });
    }, 500);

    sessions.set(interaction.user.id, session);
  } else {
    // All days done, save to database
    try {
      const weekStart = getMondayOfWeek();
      await db.setUserAvailability(interaction.user.id, session.guildId, weekStart, session.data);

      cleanupSession(interaction.user.id);

      const summary = session.selectedDays.map(d => {
        const ranges = session.data[d];
        const dayLabel = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }[d];
        return `**${dayLabel}:** ${ranges.map(r => `${r.start}-${r.end}`).join(', ')}`;
      }).join('\n');

      const embed = createSuccessEmbed(
        'Availability Set!',
        `Your availability for this week has been saved:\n\n${summary}`
      );
      embed.setFooter({ text: `Data: ${JSON.stringify({ user_id: interaction.user.id, week: weekStart, availability: session.data })}` });

      await interaction.reply({
        embeds: [embed],
        ephemeral: true
      });
    } catch (error) {
      console.error('Error saving availability:', error.message);
      cleanupSession(interaction.user.id);
      await interaction.reply({
        embeds: [createErrorEmbed('Save Failed', 'Could not save your availability. Please try again.')],
        ephemeral: true
      }).catch(() => {});
    }
  }
}

// Helper to create info embed
function createInfoEmbed(title, description) {
  const { EmbedBuilder } = require('discord.js');
  return new EmbedBuilder()
    .setColor(0x3498db)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp();
}
