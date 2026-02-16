'use client';

import { motion } from 'framer-motion';
import { 
  ClipboardList, 
  Calendar, 
  Clock, 
  MessageCircle, 
  Trophy, 
  BarChart3,
  ArrowRight
} from 'lucide-react';

const features = [
  {
    icon: ClipboardList,
    title: 'Task Management',
    description: 'Create, assign, and track tasks with priorities, deadlines, dependencies, and checklists. Use the interactive wizard or slash commands.',
    color: 'from-blue-500 to-cyan-500',
    features: ['Interactive creation wizard', 'Multi-assignee support', 'Checklists & comments', 'DM assignment notifications'],
  },
  {
    icon: Calendar,
    title: 'Meeting Scheduler',
    description: 'Schedule meetings with an interactive wizard, manage RSVPs, take notes, and track action items effortlessly.',
    color: 'from-green-500 to-emerald-500',
    features: ['Interactive meeting wizard', 'Multi-participant selection', 'RSVP system', 'Meeting notes & action items'],
  },
  {
    icon: Clock,
    title: 'Team Availability',
    description: 'Team members can set their weekly availability. Auto-resets every Sunday at 10 AM with an @everyone reminder.',
    color: 'from-purple-500 to-pink-500',
    features: ['Weekly availability tracking', 'Day & time selection', 'Team view', 'Auto-reset reminders'],
  },
  {
    icon: MessageCircle,
    title: 'Smart Notifications',
    description: 'Automatic DM notifications for task assignments and deadline reminders. Server alerts 1 day before due dates.',
    color: 'from-green-500 to-teal-500',
    features: ['Assignment DM alerts', '1-day deadline reminders', 'Server channel alerts', 'WhatsApp integration'],
  },
  {
    icon: Trophy,
    title: 'Gamification',
    description: 'Earn XP, level up, and compete on the leaderboard. Productivity has never been more fun!',
    color: 'from-yellow-500 to-orange-500',
    features: ['XP system', 'Level progression', 'Leaderboards', 'Achievements'],
  },
  {
    icon: BarChart3,
    title: 'Beautiful Embeds',
    description: 'Every bot response is a rich, color-coded embed. Success, error, info, and warning states all look polished.',
    color: 'from-pink-500 to-red-500',
    features: ['Color-coded responses', 'Interactive buttons', 'User select menus', 'Modal forms'],
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

export function Features() {
  return (
    <section id="features" className="py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="inline-block px-4 py-2 rounded-full glass text-sm font-medium mb-4">
            ✨ Features
          </span>
          <h2 className="text-4xl sm:text-5xl font-bold mb-4">
            Everything you need to
            <br />
            <span className="gradient-text">stay productive</span>
          </h2>
          <p className="text-lg text-[var(--text-secondary)] max-w-2xl mx-auto">
            From task management to WhatsApp alerts, Ori Bot has everything your team needs 
            to collaborate effectively.
          </p>
        </motion.div>

        {/* Features Grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              variants={itemVariants}
              className="group relative"
            >
              <div className="relative p-6 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-all duration-300 overflow-hidden h-full">
                {/* Hover gradient */}
                <div className={`absolute inset-0 bg-gradient-to-br ${feature.color} opacity-0 group-hover:opacity-5 transition-opacity duration-300`} />
                
                {/* Icon */}
                <div className={`relative w-14 h-14 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className="w-7 h-7 text-white" />
                </div>
                
                {/* Content */}
                <h3 className="text-xl font-bold mb-2">{feature.title}</h3>
                <p className="text-[var(--text-secondary)] mb-4 text-sm">{feature.description}</p>
                
                {/* Feature list */}
                <ul className="space-y-2 mb-4">
                  {feature.features.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm">
                      <div className={`w-1.5 h-1.5 rounded-full bg-gradient-to-r ${feature.color}`} />
                      {item}
                    </li>
                  ))}
                </ul>
                
                {/* Learn more link */}
                <motion.a
                  href="#commands"
                  className="inline-flex items-center gap-1 text-sm font-medium text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity"
                  whileHover={{ x: 5 }}
                >
                  Learn more
                  <ArrowRight className="w-4 h-4" />
                </motion.a>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
