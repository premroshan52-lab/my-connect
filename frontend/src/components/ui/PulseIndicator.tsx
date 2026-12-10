import { useAuraMotion } from '@/components/aura/MotionProvider'
import { cn } from '@/lib/utils'

interface PulseIndicatorProps {
  tone?: 'success' | 'primary' | 'warning' | 'danger' | 'muted'
  pulse?: boolean
  size?: 'sm' | 'md'
  className?: string
}

const TONE_MAP = {
  success: 'bg-success',
  primary: 'bg-primary',
  warning: 'bg-warning',
  danger: 'bg-danger',
  muted: 'bg-muted-foreground',
}

export function PulseIndicator({
  tone = 'success',
  pulse = true,
  size = 'sm',
  className,
}: PulseIndicatorProps) {
  const { isReducedMotion, isPageVisible } = useAuraMotion()
  const animate = pulse && !isReducedMotion && isPageVisible
  const dotSize = size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5'

  return (
    <span className={cn('relative inline-flex items-center justify-center', dotSize, className)}>
      {animate && (
        <span
          className={cn(
            'absolute inline-flex h-full w-full animate-ping rounded-full opacity-55',
            TONE_MAP[tone],
          )}
        />
      )}
      <span className={cn('relative inline-flex rounded-full', dotSize, TONE_MAP[tone])} />
    </span>
  )
}
