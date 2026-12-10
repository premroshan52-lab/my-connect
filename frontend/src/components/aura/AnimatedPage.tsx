import React from 'react'
import { motion } from 'motion/react'
import { AURA_DURATIONS, AURA_EASE } from '@/lib/motion'

interface AnimatedPageProps {
  children: React.ReactNode
  className?: string
}

export function AnimatedPage({ children, className = '' }: AnimatedPageProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: AURA_DURATIONS.page, ease: AURA_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
