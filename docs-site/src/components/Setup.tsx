'use client';

import { motion } from 'framer-motion';
import { 
  MessageCircle, 
  Key, 
  Phone, 
  CheckCircle,
  ArrowRight,
  Bot
} from 'lucide-react';

const steps = [
  {
    icon: Key,
    title: 'Get WhatsApp API Access',
    description: 'Sign up at Meta for Developers and create a WhatsApp Business app.',
    action: 'Go to Meta for Developers',
    link: 'https://developers.facebook.com/',
  },
  {
    icon: Phone,
    title: 'Add Your Phone Number',
    description: 'Register your phone number in the WhatsApp Business API dashboard.',
    action: 'Add Phone',
    link: '#',
  },
  {
    icon: MessageCircle,
    title: 'Get Group ID',
    description: 'Use the API to get your WhatsApp group ID where you want alerts.',
    action: 'Learn How',
    link: '#',
  },
  {
    icon: Bot,
    title: 'Configure Bot',
    description: 'Use /whatsapp set command in Discord to link your group.',
    action: 'View Command',
    link: '#commands',
  },
];

export function Setup() {
  return (
    <section id="setup" className="py-24 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[var(--primary)]/5 to-transparent" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="inline-block px-4 py-2 rounded-full glass text-sm font-medium mb-4">
            📱 Setup
          </span>
          <h2 className="text-4xl sm:text-5xl font-bold mb-4">
            WhatsApp <span className="gradient-text">Integration</span>
          </h2>
          <p className="text-lg text-[var(--text-secondary)] max-w-2xl mx-auto">
            Get task reminders and meeting alerts directly on WhatsApp in 4 simple steps.
          </p>
        </motion.div>

        {/* Steps */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, index) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="relative"
            >
              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-12 left-full w-full h-0.5 bg-gradient-to-r from-[var(--primary)]/50 to-transparent -z-10" />
              )}
              
              <div className="p-6 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-all duration-300 h-full flex flex-col">
                {/* Step number */}
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--primary)] to-[var(--primary-dark)] flex items-center justify-center">
                    <step.icon className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-4xl font-bold text-[var(--border)]">0{index + 1}</span>
                </div>
                
                <h3 className="text-lg font-bold mb-2">{step.title}</h3>
                <p className="text-sm text-[var(--text-secondary)] mb-4 flex-1">{step.description}</p>
                
                <motion.a
                  href={step.link}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[var(--primary)]"
                  whileHover={{ x: 5 }}
                >
                  {step.action}
                  <ArrowRight className="w-4 h-4" />
                </motion.a>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Features List */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-16 p-8 rounded-2xl bg-gradient-to-br from-[var(--primary)]/10 to-[var(--accent-blue)]/10 border border-[var(--primary)]/20"
        >
          <h3 className="text-2xl font-bold text-center mb-8">
            {"What you'll get on WhatsApp"}
          </h3>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              'Task deadline reminders',
              'Meeting 15-min alerts',
              'Task assignments',
              'Blocked task unblocked',
              'Urgent task pings',
              'Daily summary',
              'Weekly reports',
              'Custom notifications',
            ].map((feature, index) => (
              <motion.div
                key={feature}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
                className="flex items-center gap-2 p-3 rounded-xl bg-[var(--card)]"
              >
                <CheckCircle className="w-5 h-5 text-[var(--accent-green)] flex-shrink-0" />
                <span className="text-sm">{feature}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
