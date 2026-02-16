const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data', 'tasks.db');

class Database {
  constructor() {
    this.db = new sqlite3.Database(dbPath);
    this.init();
  }

  init() {
    // Tasks table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        created_by TEXT NOT NULL,
        assigned_to TEXT,
        title TEXT NOT NULL,
        description TEXT,
        urgency TEXT DEFAULT 'medium',
        status TEXT DEFAULT 'pending',
        deadline TIMESTAMP,
        estimated_hours INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP
      )
    `);

    // Checklist items
    this.db.run(`
      CREATE TABLE IF NOT EXISTS checklist_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        completed BOOLEAN DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      )
    `);

    // User settings for alerts
    this.db.run(`
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY,
        guild_id TEXT NOT NULL,
        urgent_alert_hours INTEGER DEFAULT 4,
        alerts_enabled BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Reminders log
    this.db.run(`
      CREATE TABLE IF NOT EXISTS reminders_sent (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        reminder_type TEXT NOT NULL,
        sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Guild settings (for WhatsApp integration, etc.)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS guild_settings (
        guild_id TEXT PRIMARY KEY,
        whatsapp_group_id TEXT,
        whatsapp_enabled BOOLEAN DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // ==================== NEW FEATURES ====================

    // Task dependencies (blockers)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS task_dependencies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        depends_on_task_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
        FOREIGN KEY (depends_on_task_id) REFERENCES tasks(id) ON DELETE CASCADE,
        UNIQUE(task_id, depends_on_task_id)
      )
    `);

    // Task comments
    this.db.run(`
      CREATE TABLE IF NOT EXISTS task_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      )
    `);

    // Activity log (for task history)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS activity_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      )
    `);

    // User stats (gamification)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS user_stats (
        user_id TEXT PRIMARY KEY,
        guild_id TEXT NOT NULL,
        xp INTEGER DEFAULT 0,
        level INTEGER DEFAULT 1,
        tasks_completed INTEGER DEFAULT 0,
        tasks_created INTEGER DEFAULT 0,
        current_streak INTEGER DEFAULT 0,
        longest_streak INTEGER DEFAULT 0,
        last_completion_date TEXT,
        total_time_tracked INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Time tracking entries
    this.db.run(`
      CREATE TABLE IF NOT EXISTS time_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        ended_at TIMESTAMP,
        duration_seconds INTEGER DEFAULT 0,
        is_running BOOLEAN DEFAULT 1,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      )
    `);

    // Task templates
    this.db.run(`
      CREATE TABLE IF NOT EXISTS task_templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        created_by TEXT NOT NULL,
        name TEXT NOT NULL,
        title_template TEXT NOT NULL,
        description_template TEXT,
        urgency TEXT DEFAULT 'medium',
        checklist_items TEXT, -- JSON array
        estimated_hours INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // ==================== MEETINGS FEATURE ====================

    // Meetings table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS meetings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        created_by TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        agenda TEXT,
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP,
        timezone TEXT DEFAULT 'UTC',
        location TEXT,
        meeting_url TEXT,
        status TEXT DEFAULT 'scheduled',
        recurring_type TEXT, -- 'none', 'daily', 'weekly', 'biweekly', 'monthly'
        recurring_parent_id INTEGER,
        reminder_sent BOOLEAN DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (recurring_parent_id) REFERENCES meetings(id) ON DELETE SET NULL
      )
    `);

    // Meeting participants
    this.db.run(`
      CREATE TABLE IF NOT EXISTS meeting_participants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        is_required BOOLEAN DEFAULT 1,
        added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
        UNIQUE(meeting_id, user_id)
      )
    `);

    // RSVP responses
    this.db.run(`
      CREATE TABLE IF NOT EXISTS meeting_rsvp (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        response TEXT NOT NULL, -- 'accepted', 'declined', 'tentative'
        responded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
        UNIQUE(meeting_id, user_id)
      )
    `);

    // Meeting notes
    this.db.run(`
      CREATE TABLE IF NOT EXISTS meeting_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        note_type TEXT DEFAULT 'note', -- 'note', 'decision', 'action_item'
        content TEXT NOT NULL,
        task_id INTEGER, -- if action_item is linked to a task
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
      )
    `);

    // Meeting reminders log
    this.db.run(`
      CREATE TABLE IF NOT EXISTS meeting_reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meeting_id INTEGER NOT NULL,
        user_id TEXT NOT NULL,
        reminder_type TEXT NOT NULL, -- '15min', '1hour', '1day'
        sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE
      )
    `);

    // Add rsvp_message_id and rsvp_channel_id columns to meetings (safe to run multiple times)
    this.db.run(`ALTER TABLE meetings ADD COLUMN rsvp_message_id TEXT`, () => {});
    this.db.run(`ALTER TABLE meetings ADD COLUMN rsvp_channel_id TEXT`, () => {});

    // ==================== AVAILABILITY FEATURE ====================

    // User weekly availability
    this.db.run(`
      CREATE TABLE IF NOT EXISTS user_availability (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        week_start_date TEXT NOT NULL, -- YYYY-MM-DD format (Monday of the week)
        availability_data TEXT NOT NULL, -- JSON: {mon: [{start: "09:00", end: "17:00"}], tue: [...], ...}
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, guild_id, week_start_date)
      )
    `);
  }

  // ==================== TASK OPERATIONS ====================

  createTask(task) {
    return new Promise((resolve, reject) => {
      const { guild_id, channel_id, created_by, assigned_to, title, description, urgency, deadline, estimated_hours } = task;
      this.db.run(
        `INSERT INTO tasks (guild_id, channel_id, created_by, assigned_to, title, description, urgency, deadline, estimated_hours)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [guild_id, channel_id, created_by, assigned_to, title, description, urgency, deadline, estimated_hours],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getTask(id) {
    return new Promise((resolve, reject) => {
      this.db.get(`SELECT * FROM tasks WHERE id = ?`, [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  getTasks(filters = {}) {
    return new Promise((resolve, reject) => {
      let query = 'SELECT * FROM tasks WHERE 1=1';
      const params = [];

      if (filters.guild_id) {
        query += ' AND guild_id = ?';
        params.push(filters.guild_id);
      }
      if (filters.assigned_to) {
        // Support comma-separated multi-assignee: match if the user ID appears in the list
        query += " AND INSTR(',' || assigned_to || ',', ',' || ? || ',') > 0";
        params.push(filters.assigned_to);
      }
      if (filters.status) {
        query += ' AND status = ?';
        params.push(filters.status);
      }
      if (filters.urgency) {
        query += ' AND urgency = ?';
        params.push(filters.urgency);
      }
      if (filters.created_by) {
        query += ' AND created_by = ?';
        params.push(filters.created_by);
      }

      query += ' ORDER BY created_at DESC';

      this.db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  updateTask(id, updates) {
    return new Promise((resolve, reject) => {
      const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
      const values = Object.values(updates);
      
      this.db.run(
        `UPDATE tasks SET ${fields} WHERE id = ?`,
        [...values, id],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  completeTask(id) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE tasks SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [id],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  deleteTask(id) {
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM tasks WHERE id = ?`, [id], function(err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  }

  // ==================== CHECKLIST OPERATIONS ====================

  addChecklistItem(taskId, content) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO checklist_items (task_id, content) VALUES (?, ?)`,
        [taskId, content],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getChecklistItems(taskId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM checklist_items WHERE task_id = ? ORDER BY created_at`,
        [taskId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  toggleChecklistItem(id) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE checklist_items SET completed = NOT completed WHERE id = ?`,
        [id],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  deleteChecklistItem(id) {
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM checklist_items WHERE id = ?`, [id], function(err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  }

  // ==================== USER SETTINGS ====================

  getUserSettings(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(`SELECT * FROM user_settings WHERE user_id = ?`, [userId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  setUserSettings(userId, guildId, settings) {
    return new Promise((resolve, reject) => {
      const { urgent_alert_hours, alerts_enabled } = settings;
      this.db.run(
        `INSERT INTO user_settings (user_id, guild_id, urgent_alert_hours, alerts_enabled)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
         urgent_alert_hours = excluded.urgent_alert_hours,
         alerts_enabled = excluded.alerts_enabled,
         updated_at = CURRENT_TIMESTAMP`,
        [userId, guildId, urgent_alert_hours, alerts_enabled],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  // ==================== REMINDERS ====================

  logReminder(taskId, userId, reminderType) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO reminders_sent (task_id, user_id, reminder_type) VALUES (?, ?, ?)`,
        [taskId, userId, reminderType],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getRecentReminders(taskId, userId, reminderType, hours = 24) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT COUNT(*) as count FROM reminders_sent 
         WHERE task_id = ? AND user_id = ? AND reminder_type = ? 
         AND sent_at > datetime('now', '-${hours} hours')`,
        [taskId, userId, reminderType],
        (err, row) => {
          if (err) reject(err);
          else resolve(row.count > 0);
        }
      );
    });
  }

  getTasksWithDeadlines(guildId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM tasks 
         WHERE guild_id = ? AND status != 'completed' AND deadline IS NOT NULL`,
        [guildId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // ==================== TASK DEPENDENCIES ====================

  addTaskDependency(taskId, dependsOnTaskId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO task_dependencies (task_id, depends_on_task_id) VALUES (?, ?)`,
        [taskId, dependsOnTaskId],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  removeTaskDependency(taskId, dependsOnTaskId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `DELETE FROM task_dependencies WHERE task_id = ? AND depends_on_task_id = ?`,
        [taskId, dependsOnTaskId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  getTaskDependencies(taskId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT t.* FROM tasks t
         INNER JOIN task_dependencies td ON t.id = td.depends_on_task_id
         WHERE td.task_id = ?`,
        [taskId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  getBlockedTasks(taskId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT t.* FROM tasks t
         INNER JOIN task_dependencies td ON t.id = td.task_id
         WHERE td.depends_on_task_id = ?`,
        [taskId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  checkTaskBlocked(taskId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT COUNT(*) as count FROM task_dependencies td
         INNER JOIN tasks t ON td.depends_on_task_id = t.id
         WHERE td.task_id = ? AND t.status != 'completed'`,
        [taskId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row.count > 0);
        }
      );
    });
  }

  // ==================== TASK COMMENTS ====================

  addTaskComment(taskId, userId, content) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO task_comments (task_id, user_id, content) VALUES (?, ?, ?)`,
        [taskId, userId, content],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getTaskComments(taskId, limit = 20) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM task_comments WHERE task_id = ? ORDER BY created_at DESC LIMIT ?`,
        [taskId, limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  deleteTaskComment(commentId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `DELETE FROM task_comments WHERE id = ?`,
        [commentId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  // ==================== ACTIVITY LOG ====================

  logActivity(taskId, userId, action, details = null) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO activity_log (task_id, user_id, action, details) VALUES (?, ?, ?, ?)`,
        [taskId, userId, action, details],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getActivityLog(taskId, limit = 10) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM activity_log WHERE task_id = ? ORDER BY created_at DESC LIMIT ?`,
        [taskId, limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // ==================== USER STATS (GAMIFICATION) ====================

  getUserStats(userId, guildId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT * FROM user_stats WHERE user_id = ? AND guild_id = ?`,
        [userId, guildId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  async addUserXP(userId, guildId, xpAmount) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO user_stats (user_id, guild_id, xp, level, tasks_completed)
         VALUES (?, ?, ?, 1, 0)
         ON CONFLICT(user_id) DO UPDATE SET
         xp = xp + ?,
         updated_at = CURRENT_TIMESTAMP`,
        [userId, guildId, xpAmount, xpAmount],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  async updateTaskCompletionStats(userId, guildId) {
    const today = new Date().toISOString().split('T')[0];
    
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO user_stats (user_id, guild_id, tasks_completed, current_streak, longest_streak, last_completion_date)
         VALUES (?, ?, 1, 1, 1, ?)
         ON CONFLICT(user_id) DO UPDATE SET
         tasks_completed = tasks_completed + 1,
         current_streak = CASE 
           WHEN last_completion_date = date('now', '-1 day') THEN current_streak + 1
           WHEN last_completion_date = date('now') THEN current_streak
           ELSE 1
         END,
         longest_streak = CASE
           WHEN last_completion_date = date('now', '-1 day') AND current_streak + 1 > longest_streak THEN current_streak + 1
           ELSE longest_streak
         END,
         last_completion_date = ?,
         updated_at = CURRENT_TIMESTAMP`,
        [userId, guildId, today, today],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  async checkLevelUp(userId, guildId) {
    const stats = await this.getUserStats(userId, guildId);
    if (!stats) return { leveledUp: false, newLevel: 1 };

    const xp = stats.xp;
    const currentLevel = stats.level;
    const newLevel = Math.floor(Math.sqrt(xp / 100)) + 1;

    if (newLevel > currentLevel) {
      await new Promise((resolve, reject) => {
        this.db.run(
          `UPDATE user_stats SET level = ? WHERE user_id = ? AND guild_id = ?`,
          [newLevel, userId, guildId],
          function(err) {
            if (err) reject(err);
            else resolve();
          }
        );
      });
      return { leveledUp: true, newLevel, oldLevel: currentLevel };
    }
    return { leveledUp: false, newLevel: currentLevel };
  }

  getLeaderboard(guildId, limit = 10) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT user_id, xp, level, tasks_completed, current_streak, longest_streak
         FROM user_stats WHERE guild_id = ? ORDER BY xp DESC LIMIT ?`,
        [guildId, limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // ==================== TIME TRACKING ====================

  startTimeTracking(taskId, userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO time_entries (task_id, user_id, started_at, is_running) VALUES (?, ?, CURRENT_TIMESTAMP, 1)`,
        [taskId, userId],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  stopTimeTracking(entryId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE time_entries 
         SET ended_at = CURRENT_TIMESTAMP, 
             duration_seconds = (julianday('now') - julianday(started_at)) * 86400,
             is_running = 0
         WHERE id = ?`,
        [entryId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  getRunningTimeEntry(userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT * FROM time_entries WHERE user_id = ? AND is_running = 1 ORDER BY started_at DESC LIMIT 1`,
        [userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  getTaskTimeEntries(taskId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM time_entries WHERE task_id = ? ORDER BY started_at DESC`,
        [taskId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  getUserTimeEntries(userId, days = 7) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT te.*, t.title as task_title FROM time_entries te
         INNER JOIN tasks t ON te.task_id = t.id
         WHERE te.user_id = ? AND te.started_at > datetime('now', '-${days} days')
         ORDER BY te.started_at DESC`,
        [userId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  getTotalTimeTracked(taskId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT COALESCE(SUM(duration_seconds), 0) as total FROM time_entries WHERE task_id = ? AND is_running = 0`,
        [taskId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row.total);
        }
      );
    });
  }

  // ==================== TASK TEMPLATES ====================

  createTemplate(template) {
    return new Promise((resolve, reject) => {
      const { guild_id, created_by, name, title_template, description_template, urgency, checklist_items, estimated_hours } = template;
      this.db.run(
        `INSERT INTO task_templates (guild_id, created_by, name, title_template, description_template, urgency, checklist_items, estimated_hours)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [guild_id, created_by, name, title_template, description_template, urgency, JSON.stringify(checklist_items || []), estimated_hours],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getTemplate(id) {
    return new Promise((resolve, reject) => {
      this.db.get(`SELECT * FROM task_templates WHERE id = ?`, [id], (err, row) => {
        if (err) reject(err);
        else {
          if (row && row.checklist_items) {
            try {
              row.checklist_items = JSON.parse(row.checklist_items);
            } catch (e) {
              row.checklist_items = [];
            }
          }
          resolve(row);
        }
      });
    });
  }

  getTemplates(guildId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM task_templates WHERE guild_id = ? ORDER BY name`,
        [guildId],
        (err, rows) => {
          if (err) reject(err);
          else {
            rows.forEach(row => {
              if (row.checklist_items) {
                try {
                  row.checklist_items = JSON.parse(row.checklist_items);
                } catch (e) {
                  row.checklist_items = [];
                }
              }
            });
            resolve(rows);
          }
        }
      );
    });
  }

  deleteTemplate(id) {
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM task_templates WHERE id = ?`, [id], function(err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  }

  // ==================== MEETING OPERATIONS ====================

  createMeeting(meeting) {
    return new Promise((resolve, reject) => {
      const { 
        guild_id, channel_id, created_by, title, description, agenda,
        start_time, end_time, timezone, location, meeting_url, recurring_type, recurring_parent_id 
      } = meeting;
      this.db.run(
        `INSERT INTO meetings (guild_id, channel_id, created_by, title, description, agenda, start_time, end_time, timezone, location, meeting_url, recurring_type, recurring_parent_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [guild_id, channel_id, created_by, title, description, agenda, start_time, end_time, timezone, location, meeting_url, recurring_type || 'none', recurring_parent_id],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getMeeting(id) {
    return new Promise((resolve, reject) => {
      this.db.get(`SELECT * FROM meetings WHERE id = ?`, [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  getMeetings(filters = {}) {
    return new Promise((resolve, reject) => {
      let query = 'SELECT * FROM meetings WHERE 1=1';
      const params = [];

      if (filters.guild_id) {
        query += ' AND guild_id = ?';
        params.push(filters.guild_id);
      }
      if (filters.status) {
        query += ' AND status = ?';
        params.push(filters.status);
      }
      if (filters.upcoming) {
        query += ' AND start_time > datetime("now") AND status = "scheduled"';
      }
      if (filters.user_id) {
        query += ' AND id IN (SELECT meeting_id FROM meeting_participants WHERE user_id = ?)';
        params.push(filters.user_id);
      }
      if (filters.start_after) {
        query += ' AND start_time >= ?';
        params.push(filters.start_after);
      }
      if (filters.start_before) {
        query += ' AND start_time <= ?';
        params.push(filters.start_before);
      }

      query += ' ORDER BY start_time ASC';

      if (filters.limit) {
        query += ` LIMIT ?`;
        params.push(filters.limit);
      }

      this.db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  updateMeeting(id, updates) {
    return new Promise((resolve, reject) => {
      const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
      const values = Object.values(updates);
      
      this.db.run(
        `UPDATE meetings SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [...values, id],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  cancelMeeting(id) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE meetings SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [id],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  deleteMeeting(id) {
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM meetings WHERE id = ?`, [id], function(err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  }

  // ==================== MEETING PARTICIPANTS ====================

  addMeetingParticipant(meetingId, userId, isRequired = true) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO meeting_participants (meeting_id, user_id, is_required) VALUES (?, ?, ?)
         ON CONFLICT(meeting_id, user_id) DO UPDATE SET is_required = excluded.is_required`,
        [meetingId, userId, isRequired],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  removeMeetingParticipant(meetingId, userId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `DELETE FROM meeting_participants WHERE meeting_id = ? AND user_id = ?`,
        [meetingId, userId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  getMeetingParticipants(meetingId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM meeting_participants WHERE meeting_id = ?`,
        [meetingId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // ==================== RSVP OPERATIONS ====================

  setRSVP(meetingId, userId, response) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO meeting_rsvp (meeting_id, user_id, response) VALUES (?, ?, ?)
         ON CONFLICT(meeting_id, user_id) DO UPDATE SET response = excluded.response, responded_at = CURRENT_TIMESTAMP`,
        [meetingId, userId, response],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getRSVP(meetingId, userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT * FROM meeting_rsvp WHERE meeting_id = ? AND user_id = ?`,
        [meetingId, userId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  setMeetingRsvpMessage(meetingId, channelId, messageId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE meetings SET rsvp_channel_id = ?, rsvp_message_id = ? WHERE id = ?`,
        [channelId, messageId, meetingId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  getMeetingRSVPs(meetingId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM meeting_rsvp WHERE meeting_id = ? ORDER BY responded_at DESC`,
        [meetingId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  getRSVPCounts(meetingId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT response, COUNT(*) as count FROM meeting_rsvp WHERE meeting_id = ? GROUP BY response`,
        [meetingId],
        (err, rows) => {
          if (err) reject(err);
          else {
            const counts = { accepted: 0, declined: 0, tentative: 0 };
            rows.forEach(row => counts[row.response] = row.count);
            resolve(counts);
          }
        }
      );
    });
  }

  // ==================== MEETING NOTES ====================

  addMeetingNote(meetingId, userId, content, noteType = 'note', taskId = null) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO meeting_notes (meeting_id, user_id, content, note_type, task_id) VALUES (?, ?, ?, ?, ?)`,
        [meetingId, userId, content, noteType, taskId],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getMeetingNotes(meetingId, noteType = null) {
    return new Promise((resolve, reject) => {
      let query = `SELECT * FROM meeting_notes WHERE meeting_id = ?`;
      const params = [meetingId];
      
      if (noteType) {
        query += ' AND note_type = ?';
        params.push(noteType);
      }
      
      query += ' ORDER BY created_at DESC';
      
      this.db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  deleteMeetingNote(noteId) {
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM meeting_notes WHERE id = ?`, [noteId], function(err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  }

  // ==================== MEETING REMINDERS ====================

  logMeetingReminder(meetingId, userId, reminderType) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO meeting_reminders (meeting_id, user_id, reminder_type) VALUES (?, ?, ?)`,
        [meetingId, userId, reminderType],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  getRecentMeetingReminder(meetingId, userId, reminderType) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT COUNT(*) as count FROM meeting_reminders 
         WHERE meeting_id = ? AND user_id = ? AND reminder_type = ? 
         AND sent_at > datetime('now', '-1 hour')`,
        [meetingId, userId, reminderType],
        (err, row) => {
          if (err) reject(err);
          else resolve(row.count > 0);
        }
      );
    });
  }

  getUpcomingMeetingsForReminders(minutes) {
    return new Promise((resolve, reject) => {
      // Get meetings starting in the next X minutes that haven't had reminder sent
      this.db.all(
        `SELECT m.*, GROUP_CONCAT(mp.user_id) as participant_ids
         FROM meetings m
         LEFT JOIN meeting_participants mp ON m.id = mp.meeting_id
         WHERE m.status = 'scheduled'
         AND datetime(m.start_time) BETWEEN datetime('now') AND datetime('now', '+${minutes} minutes')
         AND m.reminder_sent = 0
         GROUP BY m.id`,
        (err, rows) => {
          if (err) reject(err);
          else {
            rows.forEach(row => {
              row.participant_ids = row.participant_ids ? row.participant_ids.split(',') : [];
            });
            resolve(rows);
          }
        }
      );
    });
  }

  markMeetingReminderSent(meetingId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE meetings SET reminder_sent = 1 WHERE id = ?`,
        [meetingId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  // ==================== CALENDAR VIEW ====================

  getCalendarEvents(guildId, startDate, endDate) {
    return new Promise((resolve, reject) => {
      // Get both meetings and tasks with deadlines in the date range
      const query = `
        SELECT 
          'meeting' as type,
          id,
          title,
          start_time as datetime,
          status,
          NULL as urgency
        FROM meetings
        WHERE guild_id = ? AND status = 'scheduled'
        AND date(start_time) BETWEEN date(?) AND date(?)
        
        UNION ALL
        
        SELECT 
          'task' as type,
          id,
          title,
          deadline as datetime,
          status,
          urgency
        FROM tasks
        WHERE guild_id = ? AND status != 'completed' AND deadline IS NOT NULL
        AND date(deadline) BETWEEN date(?) AND date(?)
        
        ORDER BY datetime ASC
      `;
      
      this.db.all(query, [guildId, startDate, endDate, guildId, startDate, endDate], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  // ==================== GUILD SETTINGS (WhatsApp Integration) ====================

  getGuildSettings(guildId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT * FROM guild_settings WHERE guild_id = ?`,
        [guildId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  setGuildWhatsAppGroup(guildId, whatsappGroupId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO guild_settings (guild_id, whatsapp_group_id, whatsapp_enabled)
         VALUES (?, ?, 1)
         ON CONFLICT(guild_id) DO UPDATE SET
         whatsapp_group_id = excluded.whatsapp_group_id,
         whatsapp_enabled = 1,
         updated_at = CURRENT_TIMESTAMP`,
        [guildId, whatsappGroupId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  disableGuildWhatsApp(guildId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE guild_settings SET whatsapp_enabled = 0 WHERE guild_id = ?`,
        [guildId],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }

  // ==================== AVAILABILITY OPERATIONS ====================

  // Set or update user availability for a specific week
  setUserAvailability(userId, guildId, weekStartDate, availabilityData) {
    return new Promise((resolve, reject) => {
      const dataJson = JSON.stringify(availabilityData);
      this.db.run(
        `INSERT INTO user_availability (user_id, guild_id, week_start_date, availability_data)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, guild_id, week_start_date) DO UPDATE SET
         availability_data = excluded.availability_data,
         updated_at = CURRENT_TIMESTAMP`,
        [userId, guildId, weekStartDate, dataJson],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  // Get user availability for a specific week
  getUserAvailability(userId, guildId, weekStartDate) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT * FROM user_availability WHERE user_id = ? AND guild_id = ? AND week_start_date = ?`,
        [userId, guildId, weekStartDate],
        (err, row) => {
          if (err) reject(err);
          else {
            if (row && row.availability_data) {
              row.availability_data = JSON.parse(row.availability_data);
            }
            resolve(row);
          }
        }
      );
    });
  }

  // Get all users' availability for a specific week (for team view)
  getGuildAvailability(guildId, weekStartDate) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM user_availability WHERE guild_id = ? AND week_start_date = ?`,
        [guildId, weekStartDate],
        (err, rows) => {
          if (err) reject(err);
          else {
            rows = rows.map(row => {
              if (row.availability_data) {
                row.availability_data = JSON.parse(row.availability_data);
              }
              return row;
            });
            resolve(rows);
          }
        }
      );
    });
  }

  // Delete/reset availability for all users in a guild for a specific week
  resetWeekAvailability(guildId, weekStartDate) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `DELETE FROM user_availability WHERE guild_id = ? AND week_start_date = ?`,
        [guildId, weekStartDate],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  }
}

module.exports = Database;
