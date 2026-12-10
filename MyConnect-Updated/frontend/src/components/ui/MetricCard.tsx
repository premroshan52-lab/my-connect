import React from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { AnimatedCounter } from './AnimatedCounter'
import { cn } from '@/lib/utils'

interface MetricCardProps {
  label: string
  value: number
  prefix?: string
  suffix?: string
  decimals?: number
  delta?: string
  deltaDirection?: 'up' | 'down' | 'neutral'
  subtitle?: string
  icon?: React.ReactNode
  sparkline?: number[]
  tone?: 'primary' | 'success' | 'warning' | 'danger'
  onClick?: () => void
  className?: string
}

export function MetricCard({
  label,
  value,
  prefix,
  suffix,
  decimals = 0,
  delta,
  deltaDirection = 'up',
  subtitle,
  icon,
  sparkline,
  tone = 'primary',
  onClick,
  className,
}: MetricCardProps) {
  const strokeColor =
    tone === 'success'
      ? 'var(--success)'
      : tone === 'warning'
        ? 'var(--warning)'
        : tone === 'danger'
          ? 'var(--danger)'
          : 'var(--primary)'

  const sparkPath = React.useMemo(() => {
    if (!sparkline || sparkline.length < 2) return ''
    const min = Math.min(...sparkline)
    const max = Math.max(...sparkline)
    const range = max - min || 1
    return sparkline
      .map((v, i) => {
        const x = (i / (sparkline.length - 1)) * 84
        const y = 26 - ((v - min) / range) * 20
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(' ')
  }, [sparkline])

  return (
    <div
      onClick={onClick}
      className={cn(
        'group flex flex-col justify-between rounded-2xl border bg-surface p-[var(--density-pad-card)] shadow-[var(--shadow-subtle)] transition-all',
        onClick && 'cursor-pointer hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-card)]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-muted-foreground transition-colors group-hover:bg-accent-surface group-hover:text-accent-foreground">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <div className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
            <AnimatedCounter
              value={value}
              prefix={prefix}
              suffix={suffix}
              decimals={decimals}
            />
          </div>
          {(delta || subtitle) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              {delta && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular-nums',
                    deltaDirection === 'up' && 'bg-success-surface text-success-foreground',
                    deltaDirection === 'down' && 'bg-danger-surface text-danger-foreground',
                    deltaDirection === 'neutral' && 'bg-surface-muted text-muted-foreground',
                  )}
                >
                  {deltaDirection === 'up' && <ArrowUpRight className="h-3 w-3" />}
                  {deltaDirection === 'down' && <ArrowDownRight className="h-3 w-3" />}
                  {delta}
                </span>
              )}
              {subtitle && <span className="text-muted-foreground">{subtitle}</span>}
            </div>
          )}
        </div>

        {sparkPath && (
          <svg
            width="84"
            height="30"
            viewBox="0 0 84 30"
            fill="none"
            aria-hidden="true"
            className="shrink-0 opacity-90"
          >
            <path
              d={sparkPath}
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </div>
  )
}
