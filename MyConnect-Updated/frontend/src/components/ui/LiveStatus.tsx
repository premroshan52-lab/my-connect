import { PulseIndicator } from './PulseIndicator'
import { cn } from '@/lib/utils'

interface LiveStatusProps {
  label: string
  tone?: 'success' | 'primary' | 'warning' | 'danger' | 'muted'
  pulse?: boolean
  mono?: string
  className?: string
}

const PILL_TONES = {
  success: 'bg-success-surface text-success-foreground border-success/20',
  primary: 'bg-accent-surface text-accent-foreground border-primary/20',
  warning: 'bg-warning-surface text-warning-foreground border-warning/25',
  danger: 'bg-danger-surface text-danger-foreground border-danger/25',
  muted: 'bg-surface-muted text-muted-foreground border-border',
}

export function LiveStatus({
  label,
  tone = 'success',
  pulse = true,
  mono,
  className,
}: LiveStatusProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
        PILL_TONES[tone],
        className,
      )}
    >
      <PulseIndicator tone={tone} pulse={pulse} />
      <span>{label}</span>
      {mono && <span className="font-mono text-[10px] opacity-80">{mono}</span>}
    </span>
  )
}
