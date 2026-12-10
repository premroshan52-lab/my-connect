import React from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { AURA_EASE, staggerContainer, staggerItem } from '@/lib/motion'

interface BentoGridProps {
  children: React.ReactNode
  className?: string
}

export function BentoGrid({ children, className }: BentoGridProps) {
  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className={cn(
        'grid grid-cols-1 gap-[var(--density-gap)] md:grid-cols-12',
        className,
      )}
    >
      {children}
    </motion.div>
  )
}

interface BentoCardProps {
  children: React.ReactNode
  span?: string
  clickable?: boolean
  onClick?: () => void
  className?: string
}

export function BentoCard({
  children,
  span = 'md:col-span-4',
  clickable = false,
  onClick,
  className,
}: BentoCardProps) {
  return (
    <motion.div
      variants={staggerItem}
      whileHover={clickable ? { y: -2 } : undefined}
      transition={{ duration: 0.18, ease: AURA_EASE }}
      onClick={onClick}
      className={cn(
        'rounded-2xl border bg-surface p-[var(--density-pad-card)] shadow-[var(--shadow-subtle)] transition-colors',
        clickable && 'cursor-pointer hover:border-primary/40 hover:shadow-[var(--shadow-card)]',
        span,
        className,
      )}
    >
      {children}
    </motion.div>
  )
}
