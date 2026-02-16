# Discord Task Bot 🚀

A powerful, Monday-style task tracking Discord bot with rich embeds, checklists, urgency levels, smart deadline alerts, **task dependencies**, **gamification**, **time tracking**, **collaboration features**, and **meeting scheduling**.

## ✨ Features

### Core Task Management
- ✅ **Task Management** — Create, update, and track tasks with slash commands
- 📋 **Checklists** — Add subtasks/checklist items to any task
- 🚨 **Urgency Levels** — Low, Medium, High, Critical with color-coded embeds
- 📅 **Timelines** — Set deadlines with automatic alerts
- ⏰ **Smart Alerts** — 
  - Custom urgent task reminders (user-defined hours)
  - Automatic deadline warnings (3 days, 1 day, overdue)
- 🎨 **Rich Embeds** — Beautiful Discord embeds with progress bars

### 🆕 New Features

#### ⛓️ Task Dependencies & Blockers
Prevent tasks from being completed until their dependencies are done. Perfect for workflows where order matters.
- `/dependency add` — Block a task until another is completed
- `/dependency remove` — Remove a dependency
- `/dependency view` — See task dependency chains
- Visual blocker indicator in task embeds
- Automatic "unblocked" notifications

#### 💬 Task Comments & Activity Log
Collaborate on tasks with threaded discussions and complete audit trails.
- `/comment add` — Add comments to tasks
- `/comment list` — View task discussion threads
- `/activity` — See complete task history (who did what, when)
- @mentions support in comments

#### 🏆 Gamification System
Make productivity fun with XP, levels, and leaderboards!
- XP rewards for completing tasks (Critical = 50 XP, Low = 10 XP)
- Level progression system
- Daily streak tracking
- Server-wide leaderboards
- `/stats` — View your productivity stats
- `/leaderboard` — Compete with your team

#### ⏱️ Time Tracking
Track time spent on tasks for productivity insights and billing.
- `/timetrack start` — Start tracking time
- `/timetrack stop` — Stop tracking
- `/timetrack status` — Check current session
- `/timetrack report` — View task time reports
- `/timetrack myreport` — View personal time summaries
- Compare estimated vs actual time

#### 📋 Task Templates
Create reusable templates for common workflows.
- `/template create` — Save task templates
- `/template list` — Browse available templates
- `/template use` — Create tasks from templates in one click
- Pre-filled checklists, descriptions, and urgency levels

#### 📅 Meeting Scheduling & Calendar
Schedule meetings, track RSVPs, and view everything in a calendar.
- `/meeting create` — Schedule meetings with title, time, agenda
- `/meeting list` — View upcoming meetings
- `/participant add/remove` — Manage meeting attendees
- `/rsvp` — Accept/decline/tentative responses
- `/calendar` — View meetings and task deadlines together
- 15-minute DM reminders before meetings
- `/meetingnote` — Log notes, decisions, and action items
- Recurring meetings support (daily/weekly/bi-weekly/monthly)
- Action items can auto-create tasks

## 📝 Slash Commands

### Task Management
- `/task create` — Create a new task
  - Options: title, description, urgency, assignee, deadline, estimated_hours
- `/task view` — View a specific task
- `/task list` — List all tasks (filter by status/urgency/blocked)
- `/task update` — Update task details
- `/task delete` — Delete a task
- `/task complete` — Mark task as complete (checks blockers!)

### Checklists
- `/checklist add` — Add item to task checklist
- `/checklist toggle` — Toggle checklist item completion
- `/checklist remove` — Remove checklist item

### Task Dependencies ⛓️
- `/dependency add task_id:<id> depends_on:<id>` — Add a blocker
- `/dependency remove task_id:<id> depends_on:<id>` — Remove a blocker
- `/dependency view task_id:<id>` — View dependency chain

### Collaboration 💬
- `/comment add task_id:<id> content:<text>` — Add a comment
- `/comment list task_id:<id>` — View all comments
- `/activity task_id:<id>` — View task history/audit log

### Gamification 🏆
- `/stats [user]` — View productivity stats (XP, level, streaks)
- `/leaderboard [type]` — View server leaderboard (xp/tasks/streak)

### Time Tracking ⏱️
- `/timetrack start task_id:<id>` — Start timer
- `/timetrack stop` — Stop timer
- `/timetrack status` — Check active timer
- `/timetrack report task_id:<id>` — Task time report
- `/timetrack myreport [period]` — Personal time summary

### Task Templates 📋
- `/template create` — Create a template
- `/template list` — List templates
- `/template use template_id:<id>` — Create task from template
- `/template delete template_id:<id>` — Remove a template

### Meetings & Calendar 📅
- `/meeting create` — Schedule a meeting
  - Options: title, time, duration, description, agenda, location, url, recurring
- `/meeting view id:<id>` — View meeting details
- `/meeting list [filter]` — List meetings (upcoming/mine/today/week)
- `/meeting update id:<id>` — Update meeting details
- `/meeting cancel id:<id>` — Cancel a meeting
- `/participant add meeting_id:<id> user:<user>` — Add attendee
- `/participant remove meeting_id:<id> user:<user>` — Remove attendee
- `/rsvp meeting_id:<id> response:<accept/decline/tentative>` — Respond to invitation
- `/meetingnote add meeting_id:<id> content:<text>` — Add a note
- `/meetingnote decision meeting_id:<id> content:<text>` — Log a decision
- `/meetingnote action meeting_id:<id> content:<text> [assign:<user>]` — Create action item
- `/meetingnote list meeting_id:<id>` — View meeting notes
- `/calendar [period]` — View calendar (today/week/month/7days/30days)

### Alerts & Settings
- `/alerts set hours:<n>` — Set urgent task alert interval
- `/alerts disable` — Disable alerts
- `/alerts status` — View your alert settings

### Dashboard
- `/dashboard` — Show team task overview
- `/mytasks` — Show your assigned tasks

## 🚀 Setup

### 1. Install Dependencies

```bash
cd projects/discord-task-bot
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```env
DISCORD_TOKEN=your_bot_token_here
DISCORD_CLIENT_ID=your_client_id_here
DISCORD_GUILD_ID=your_test_guild_id_here
```

### 3. Register Slash Commands

```bash
npm run deploy
```

### 4. Run the Bot

```bash
npm start
# or for development:
npm run dev
```

## 🗄️ Database Schema

SQLite database with tables:
- `tasks` — Main task storage with estimated hours
- `checklist_items` — Subtasks
- `user_settings` — User alert preferences
- `reminders_sent` — Reminder tracking
- `task_dependencies` — Task blocker relationships ⛓️
- `task_comments` — Task discussions 💬
- `activity_log` — Complete audit trail
- `user_stats` — Gamification data (XP, levels, streaks) 🏆
- `time_entries` — Time tracking sessions ⏱️
- `task_templates` — Reusable templates 📋
- `meetings` — Scheduled meetings 📅
- `meeting_participants` — Meeting attendees
- `meeting_rsvp` — RSVP responses
- `meeting_notes` — Meeting notes, decisions, action items
- `meeting_reminders` — Meeting reminder tracking

## 🎯 Example Workflows

### Creating a Bug Report Template
```
/template create 
  name:"Bug Report"
  title:"[BUG] "
  description:"**Expected:** \n**Actual:** \n**Steps to reproduce:**"
  urgency:high
  checklist:"Reproduce bug, Identify cause, Implement fix, Test fix, Deploy"
```

### Setting Up Dependencies
```
/task create title:"Design Homepage Mockup" assign:@designer urgency:high
# Task created: #42

/task create title:"Implement Homepage" assign:@developer urgency:medium
# Task created: #43

/dependency add task_id:43 depends_on:42
# Now task #43 is blocked until #42 is completed!
```

### Tracking Time
```
/timetrack start task_id:42
# ... work on task ...
/timetrack stop
# Reports time spent
```

### Scheduling a Meeting
```
/meeting create 
  title:"Sprint Planning" 
  time:"tomorrow 10am" 
  duration:"1h"
  agenda:"1. Review backlog\n2. Estimate stories\n3. Assign tasks"
  recurring:weekly

/participant add meeting_id:1 user:@teammate
# They'll get a DM reminder 15 minutes before!
```

### Viewing Calendar
```
/calendar period:week
# Shows meetings and task deadlines together
```

### Logging Meeting Outcomes
```
/meetingnote decision meeting_id:1 content:"We will use PostgreSQL for the database"
/meetingnote action meeting_id:1 content:"Set up database schema" assign:@developer
# Creates a task automatically!
```

### Team Competition
```
/leaderboard type:xp
# Shows top performers by XP

/leaderboard type:streak  
# Shows who has the longest completion streak
```

## 🎮 Gamification Details

| Action | XP Reward |
|--------|-----------|
| Create Task | 5 XP |
| Complete Low Priority | 10 XP |
| Complete Medium Priority | 20 XP |
| Complete High Priority | 35 XP |
| Complete Critical Priority | 50 XP |

**Level Formula:** Level = ⌊√(XP / 100)⌋ + 1

## 📄 License

MIT

---

Made with ❤️ for Discord teams who get things done!
