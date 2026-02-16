'use client';

import { motion } from 'framer-motion';

export function FloatingShapes() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Large floating cube */}
      <motion.div
        className="absolute top-1/4 left-1/4 w-32 h-32 rounded-3xl bg-gradient-to-br from-[var(--primary)]/20 to-[var(--accent-blue)]/20 blur-sm"
        animate={{
          y: [0, -30, 0],
          rotate: [0, 10, 0],
          scale: [1, 1.05, 1],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Small floating sphere */}
      <motion.div
        className="absolute top-1/3 right-1/4 w-16 h-16 rounded-full bg-gradient-to-br from-[var(--accent-green)]/30 to-[var(--accent-blue)]/30"
        animate={{
          y: [0, 20, 0],
          x: [0, 15, 0],
          rotate: [0, 180, 360],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Floating ring */}
      <motion.div
        className="absolute bottom-1/3 left-1/3 w-24 h-24 rounded-full border-4 border-[var(--primary)]/20"
        animate={{
          rotate: [0, 360],
          scale: [1, 1.1, 1],
        }}
        transition={{
          duration: 15,
          repeat: Infinity,
          ease: 'linear',
        }}
      />

      {/* Small floating cubes */}
      <motion.div
        className="absolute top-1/2 right-1/3 w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--accent-orange)]/30 to-[var(--accent-red)]/30"
        animate={{
          y: [0, -40, 0],
          rotate: [0, -45, 0],
        }}
        transition={{
          duration: 6,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 1,
        }}
      />

      <motion.div
        className="absolute bottom-1/4 right-1/5 w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--accent-blue)]/20 to-[var(--primary)]/20"
        animate={{
          y: [0, 25, 0],
          rotate: [0, 20, -20, 0],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 0.5,
        }}
      />

      {/* Gradient orbs */}
      <motion.div
        className="absolute -top-20 -right-20 w-96 h-96 rounded-full bg-gradient-to-br from-[var(--primary)]/10 to-transparent blur-3xl"
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.5, 0.8, 0.5],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      <motion.div
        className="absolute -bottom-20 -left-20 w-96 h-96 rounded-full bg-gradient-to-tr from-[var(--accent-blue)]/10 to-transparent blur-3xl"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.5, 0.7, 0.5],
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 2,
        }}
      />

      {/* Grid pattern */}
      <div 
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `
            linear-gradient(to right, var(--foreground) 1px, transparent 1px),
            linear-gradient(to bottom, var(--foreground) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
        }}
      />
    </div>
  );
}
