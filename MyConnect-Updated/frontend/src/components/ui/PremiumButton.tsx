import React from 'react'
import { motion } from 'motion/react'
import { Check, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AURA_DURATIONS, AURA_EASE } from '@/lib/motion'

interface PremiumButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'success'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  status?: 'idle' | 'loading' | 'success' | 'error'
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const VARIANT_CLASSES: Record<NonNullable<PremiumButtonProps['variant']>, string> = {
  primary:
    'bg-primary text-primary-foreground shadow-xs hover:brightness-105 focus-visible:ring-2 focus-visible:ring-ring',
  secondary:
    'bg-surface-muted text-foreground hover:bg-border/70 focus-visible:ring-2 focus-visible:ring-ring',
  outline:
    'border border-border bg-surface text-foreground hover:border-primary/40 hover:bg-surface-muted/50 focus-visible:ring-2 focus-visible:ring-ring',
  ghost:
    'bg-transparent text-muted-foreground hover:bg-surface-muted/80 hover:text-foreground',
  danger:
    'bg-danger text-white hover:brightness-105 focus-visible:ring-2 focus-visible:ring-danger',
  success:
    'bg-success text-white hover:brightness-105 focus-visible:ring-2 focus-visible:ring-success',
}

const SIZE_CLASSES: Record<NonNullable<PremiumButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-9.5 px-4 text-sm rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
  icon: 'h-9 w-9 rounded-xl p-0',
}

export function PremiumButton({
  variant = 'primary',
  size = 'md',
  status = 'idle',
  leftIcon,
  rightIcon,
  children,
  className,
  disabled,
  type = 'button',
  ...props
}: PremiumButtonProps) {
  const isBusy = status === 'loading'
  const isDisabled = disabled || isBusy

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      whileHover={isDisabled ? undefined : { y: -1 }}
      whileTap={isDisabled ? undefined : { scale: 0.98 }}
      transition={{ duration: AURA_DURATIONS.micro, ease: AURA_EASE }}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center font-medium transition-colors select-none disabled:pointer-events-none disabled:opacity-55',
        VARIANT_CLASSES[status === 'success' ? 'success' : status === 'error' ? 'danger' : variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...(props as Record<string, unknown>)}
    >
      {isBusy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : status === 'success' ? (
        <Check className="h-4 w-4" />
      ) : (
        leftIcon
      )}
      {children}
      {!isBusy && status !== 'success' && rightIcon}
    </motion.button>
  )
}
