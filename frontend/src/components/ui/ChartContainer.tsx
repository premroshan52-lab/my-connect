import React from 'react'
import { AnimatedTabs } from './AnimatedTabs'
import { cn } from '@/lib/utils'

export type DateRangeOption = '7d' | '30d' | '90d'

interface ChartContainerProps {
  title: string
  subtitle?: string
  summaryText?: string
  range?: DateRangeOption
  onRangeChange?: (range: DateRangeOption) => void
  headerRight?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export function ChartContainer({
  title,
  subtitle,
  summaryText,
  range,
  onRangeChange,
  headerRight,
  children,
  className,
}: ChartContainerProps) {
  return (
    <section
      className={cn(
        'flex flex-col rounded-2xl border bg-surface p-[var(--density-pad-card)] shadow-[var(--shadow-subtle)]',
        className,
      )}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {headerRight}
          {range && onRangeChange && (
            <AnimatedTabs
              size="sm"
              layoutId={`chart-range-${title.replace(/\s+/g, '-')}`}
              value={range}
              onChange={onRangeChange}
              items={[
                { id: '7d', label: '7D' },
                { id: '30d', label: '30D' },
                { id: '90d', label: '90D' },
              ]}
            />
          )}
        </div>
      </div>

      <div className="min-h-[220px] w-full flex-1">{children}</div>

      {summaryText && (
        <p className="mt-3 border-t pt-2.5 text-[11px] text-muted-foreground">{summaryText}</p>
      )}
    </section>
  )
}

interface AuraChartTooltipProps {
  active?: boolean
  payload?: Array<{
    name?: string
    value?: number | string
    color?: string
  }>
  label?: string
  valueFormatter?: (value: number | string, name?: string) => string
}

export function AuraChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
}: AuraChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="rounded-xl border bg-surface-elevated px-3 py-2 text-xs shadow-lg">
      {label && <p className="mb-1.5 font-display font-semibold text-foreground">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || 'var(--primary)' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {valueFormatter && entry.value !== undefined
                ? valueFormatter(entry.value, entry.name)
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
