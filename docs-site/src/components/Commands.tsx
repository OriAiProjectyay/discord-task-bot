'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ClipboardList, 
  Calendar, 
  Clock, 
  MessageCircle, 
  Trophy,
  Copy,
  Check,
  Search,
  FileText,
  HelpCircle
} from 'lucide-react';

const categories = [
  {
    id: 'tasks',
    name: 'Tasks',
    icon: ClipboardList,
    color: 'from-blue-500 to-cyan-500',
    commands: [
      { cmd: '/task create', desc: 'Create a new task. Leave title empty for the interactive wizard with multi-user assignment!', example: '/task create  (wizard) or /task create title:"Fix bug" urgency:High assign:@user deadline:"3 days"' },
      { cmd: '/task view', desc: 'View detailed info for a specific task', example: '/task view id:42' },
      { cmd: '/task list', desc: 'List tasks with status and urgency filters', example: '/task list filter:mine urgency:High' },
      { cmd: '/task update', desc: 'Update title, description, status, or assignment', example: '/task update id:42 status:In-Progress' },
      { cmd: '/task complete', desc: 'Mark a task as done and earn XP!', example: '/task complete id:42' },
      { cmd: '/task delete', desc: 'Delete a task permanently', example: '/task delete id:42' },
      { cmd: '/mytasks', desc: 'Quick shortcut to view all your assigned tasks', example: '/mytasks' },
      { cmd: '/checklist add', desc: 'Add a sub-item to a task checklist', example: '/checklist add task_id:42 item:"Write tests"' },
      { cmd: '/checklist toggle', desc: 'Toggle a checklist item done/undone', example: '/checklist toggle item_id:7' },
      { cmd: '/checklist remove', desc: 'Remove a checklist item', example: '/checklist remove item_id:7' },
      { cmd: '/dependency add', desc: 'Block a task until another is completed', example: '/dependency add task_id:42 depends_on:41' },
      { cmd: '/dependency remove', desc: 'Remove a dependency between tasks', example: '/dependency remove task_id:42 depends_on:41' },
      { cmd: '/dependency view', desc: 'View all dependencies for a task', example: '/dependency view task_id:42' },
      { cmd: '/comment add', desc: 'Add a comment to a task', example: '/comment add task_id:42 content:"Working on it"' },
      { cmd: '/comment list', desc: 'List all comments on a task', example: '/comment list task_id:42' },
      { cmd: '/activity', desc: 'View the full activity history for a task', example: '/activity task_id:42' },
      { cmd: '/alerts set', desc: 'Set interval for urgent task alert reminders', example: '/alerts set hours:4' },
      { cmd: '/alerts disable', desc: 'Turn off task alert reminders', example: '/alerts disable' },
      { cmd: '/alerts status', desc: 'View your current alert settings', example: '/alerts status' },
    ],
  },
  {
    id: 'templates',
    name: 'Templates',
    icon: FileText,
    color: 'from-indigo-500 to-violet-500',
    commands: [
      { cmd: '/template create', desc: 'Create a reusable task template with defaults', example: '/template create name:"Bug Report" title:"Bug: ..." urgency:High checklist:"Reproduce,Fix,Test"' },
      { cmd: '/template list', desc: 'List all available templates in the server', example: '/template list' },
      { cmd: '/template use', desc: 'Create a new task from an existing template', example: '/template use template_id:3 assign:@user' },
      { cmd: '/template delete', desc: 'Delete a template', example: '/template delete template_id:3' },
    ],
  },
  {
    id: 'meetings',
    name: 'Meetings',
    icon: Calendar,
    color: 'from-green-500 to-emerald-500',
    commands: [
      { cmd: '/meeting create', desc: 'Schedule a meeting. Leave title empty for the interactive wizard with multi-participant selection!', example: '/meeting create  (wizard) or /meeting create title:"Sprint Planning" time:"today 2pm" duration:"1h" recurring:weekly' },
      { cmd: '/meeting view', desc: 'View details for a specific meeting', example: '/meeting view id:5' },
      { cmd: '/meeting list', desc: 'List upcoming meetings with filters', example: '/meeting list filter:week' },
      { cmd: '/meeting update', desc: 'Update meeting title, time, description, or agenda', example: '/meeting update id:5 time:"tomorrow 3pm"' },
      { cmd: '/meeting cancel', desc: 'Cancel a scheduled meeting', example: '/meeting cancel id:5' },
      { cmd: '/participant add', desc: 'Add a participant to a meeting', example: '/participant add meeting_id:5 user:@alice required:true' },
      { cmd: '/participant remove', desc: 'Remove a participant from a meeting', example: '/participant remove meeting_id:5 user:@alice' },
      { cmd: '/rsvp', desc: 'Respond to a meeting invitation (accept/decline/tentative)', example: '/rsvp meeting_id:5 response:Accepted' },
      { cmd: '/meetingnote add', desc: 'Add a general note to a meeting', example: '/meetingnote add meeting_id:5 content:"Discussed Q1 goals"' },
      { cmd: '/meetingnote decision', desc: 'Log a decision made during a meeting', example: '/meetingnote decision meeting_id:5 content:"Approved new budget"' },
      { cmd: '/meetingnote action', desc: 'Create an action item from a meeting', example: '/meetingnote action meeting_id:5 content:"Update docs" assign:@bob' },
      { cmd: '/meetingnote list', desc: 'List all notes, decisions, and actions from a meeting', example: '/meetingnote list meeting_id:5' },
      { cmd: '/calendar', desc: 'View calendar of meetings and task deadlines', example: '/calendar period:week' },
    ],
  },
  {
    id: 'availability',
    name: 'Availability',
    icon: Clock,
    color: 'from-purple-500 to-pink-500',
    commands: [
      { cmd: '/availability set', desc: 'Set your weekly availability using the interactive day/time wizard', example: '/availability set' },
      { cmd: '/availability view', desc: 'View your or another user\'s availability for this week', example: '/availability view user:@alice' },
      { cmd: '/availability team', desc: 'View the entire team\'s availability for this week', example: '/availability team' },
      { cmd: '/availability clear', desc: 'Clear your availability for this week', example: '/availability clear' },
    ],
  },
  {
    id: 'timetrack',
    name: 'Time Tracking',
    icon: Clock,
    color: 'from-orange-500 to-amber-500',
    commands: [
      { cmd: '/timetrack start', desc: 'Start a timer on a task', example: '/timetrack start task_id:42' },
      { cmd: '/timetrack stop', desc: 'Stop the running timer and log time', example: '/timetrack stop' },
      { cmd: '/timetrack status', desc: 'Check if you have a timer currently running', example: '/timetrack status' },
      { cmd: '/timetrack report', desc: 'View time report for a specific task', example: '/timetrack report task_id:42' },
      { cmd: '/timetrack myreport', desc: 'View your personal time tracking report', example: '/timetrack myreport period:"Last 7 days"' },
    ],
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: MessageCircle,
    color: 'from-green-500 to-teal-500',
    commands: [
      { cmd: '/whatsapp set', desc: 'Set the WhatsApp group ID for alerts', example: '/whatsapp set group_id:123456789@g.us' },
      { cmd: '/whatsapp disable', desc: 'Turn off WhatsApp reminders', example: '/whatsapp disable' },
      { cmd: '/whatsapp status', desc: 'Check WhatsApp integration status', example: '/whatsapp status' },
    ],
  },
  {
    id: 'stats',
    name: 'Stats & Gamification',
    icon: Trophy,
    color: 'from-yellow-500 to-orange-500',
    commands: [
      { cmd: '/stats', desc: 'View your XP, level, streak, and productivity stats', example: '/stats user:@alice' },
      { cmd: '/leaderboard', desc: 'View server rankings by XP, tasks completed, or streak', example: '/leaderboard type:"XP Ranking"' },
      { cmd: '/dashboard', desc: 'View the team task overview dashboard', example: '/dashboard' },
    ],
  },
  {
    id: 'help',
    name: 'Help',
    icon: HelpCircle,
    color: 'from-slate-500 to-zinc-500',
    commands: [
      { cmd: '/help', desc: 'Show all commands, or filter by category', example: '/help category:Tasks' },
    ],
  },
];

export function Commands() {
  const [activeCategory, setActiveCategory] = useState('tasks');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleCopy = (cmd: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  const activeCommands = searchQuery
    ? categories.flatMap(cat => cat.commands).filter(
        c =>
          c.cmd.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.desc.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : categories.find(c => c.id === activeCategory)?.commands ?? [];

  return (
    <section id="commands" className="py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <span className="inline-block px-4 py-2 rounded-full glass text-sm font-medium mb-4">
            {'\u{1F916}'} Commands
          </span>
          <h2 className="text-4xl sm:text-5xl font-bold mb-4">
            Command <span className="gradient-text">Reference</span>
          </h2>
          <p className="text-lg text-[var(--text-secondary)] max-w-2xl mx-auto">
            Complete list of all available commands. Click any command to copy it!
          </p>
        </motion.div>

        {/* Search */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-md mx-auto mb-12"
        >
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)]" />
            <input
              type="text"
              placeholder="Search commands..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] focus:border-[var(--primary)] focus:outline-none transition-colors"
            />
          </div>
        </motion.div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Category Sidebar */}
          {!searchQuery && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="lg:col-span-1"
            >
              <div className="space-y-2 sticky top-24">
                {categories.map((cat) => (
                  <motion.button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-300 ${
                      activeCategory === cat.id
                        ? 'bg-[var(--card)] border border-[var(--primary)]'
                        : 'hover:bg-[var(--card)]'
                    }`}
                    whileHover={{ x: 5 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${cat.color} flex items-center justify-center`}>
                      <cat.icon className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="font-medium">{cat.name}</span>
                      <span className="text-xs text-[var(--text-secondary)]">{cat.commands.length} commands</span>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Commands List */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className={searchQuery ? 'lg:col-span-4' : 'lg:col-span-3'}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={searchQuery || activeCategory}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-4"
              >
                {searchQuery && activeCommands.length === 0 && (
                  <div className="text-center py-12 text-[var(--text-secondary)]">
                    No commands found for &ldquo;{searchQuery}&rdquo;
                  </div>
                )}
                {activeCommands.map((cmd, index) => (
                  <motion.div
                    key={cmd.cmd}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="group p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-all duration-300"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <code className="px-3 py-1 rounded-lg bg-[var(--background)] text-[var(--primary)] font-mono text-sm">
                            {cmd.cmd}
                          </code>
                          <motion.button
                            onClick={() => handleCopy(cmd.example)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-[var(--card-hover)]"
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                          >
                            {copiedCmd === cmd.example ? (
                              <Check className="w-4 h-4 text-green-500" />
                            ) : (
                              <Copy className="w-4 h-4 text-[var(--text-secondary)]" />
                            )}
                          </motion.button>
                        </div>
                        <p className="text-[var(--text-secondary)] text-sm mb-2">{cmd.desc}</p>
                        <div className="text-xs text-[var(--text-secondary)] font-mono bg-[var(--background)] p-2 rounded-lg">
                          Example: {cmd.example}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
