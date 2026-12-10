import { motion } from 'motion/react'
import { springTransition } from '@/lib/motion'
import { cn } from '@/lib/utils'

interface AnimatedNavIndicatorProps {
  layoutId?: string
  className?: string
}

export function AnimatedNavIndicator({
  layoutId = 'aura-nav-active-pill',
  className,
}: AnimatedNavIndicatorProps) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={springTransition}
      className={cn(
        'absolute inset-0 rounded-xl bg-accent-surface ring-1 ring-primary/20',
        className,
      )}
    />
  )
}
