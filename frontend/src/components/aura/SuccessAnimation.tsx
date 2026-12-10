import { motion } from 'motion/react'
import { successTransition } from '@/lib/motion'

interface SuccessAnimationProps {
  size?: number
  label?: string
  sublabel?: string
}

export function SuccessAnimation({ size = 56, label, sublabel }: SuccessAnimationProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center">
      <motion.div
        initial={{ scale: 0.75, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={successTransition}
        className="flex items-center justify-center rounded-full bg-success-surface text-success"
        style={{ width: size, height: size }}
      >
        <svg
          width={size * 0.54}
          height={size * 0.54}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <motion.path
            d="M5 13l4 4L19 7"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.36, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
      </motion.div>
      {label && <p className="mt-3 font-display text-base font-semibold text-foreground">{label}</p>}
      {sublabel && <p className="mt-1 text-xs text-muted-foreground">{sublabel}</p>}
    </div>
  )
}
