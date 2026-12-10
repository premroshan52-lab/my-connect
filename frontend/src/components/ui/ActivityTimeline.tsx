import { Phone, ShieldCheck, Sparkles, UserCheck } from 'lucide-react'
import { formatRelativeTime, cn } from '@/lib/utils'
import type { ActivityLog } from '@/types/erp'

interface ActivityTimelineProps {
  items: ActivityLog[]
  maxItems?: number
  surfaceTone?: 'default' | 'ops-dark'
  className?: string
}

const CATEGORY_ICON = {
  call: Phone,
  crm: UserCheck,
  system: Sparkles,
  security: ShieldCheck,
}

const CATEGORY_DOT = {
  call: 'bg-success text-white',
  crm: 'bg-primary text-primary-foreground',
  system: 'bg-warning text-white',
  security: 'bg-danger text-white',
}

export function ActivityTimeline({
  items,
  maxItems = 6,
  surfaceTone = 'default',
  className,
}: ActivityTimelineProps) {
  const sliced = items.slice(0, maxItems)
  const isDarkOps = surfaceTone === 'ops-dark'

  return (
    <div className={cn('space-y-3', className)}>
      {sliced.map((item, idx) => {
        const Icon = CATEGORY_ICON[item.category]
        const isLast = idx === sliced.length - 1
        return (
          <div key={item.id} className="relative flex gap-3">
            {!isLast && (
              <span
                className={cn(
                  'absolute top-7 bottom-[-12px] left-3.5 w-px',
                  isDarkOps ? 'bg-[var(--ops-border)]' : 'bg-border',
                )}
              />
            )}
            <div
              className={cn(
                'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-xs',
                CATEGORY_DOT[item.category],
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <p
                  className={cn(
                    'truncate text-xs font-semibold',
                    isDarkOps ? 'text-[var(--ops-foreground)]' : 'text-foreground',
                  )}
                >
                  {item.actor}{' '}
                  <span
                    className={cn(
                      'font-normal',
                      isDarkOps ? 'text-[var(--ops-muted)]' : 'text-muted-foreground',
                    )}
                  >
                    {item.action}
                  </span>
                </p>
                <span
                  className={cn(
                    'shrink-0 font-mono text-[10px]',
                    isDarkOps ? 'text-[var(--ops-muted)]' : 'text-muted-foreground',
                  )}
                >
                  {formatRelativeTime(item.timestamp)}
                </span>
              </div>
              <p
                className={cn(
                  'mt-0.5 truncate text-[11px]',
                  isDarkOps ? 'text-[var(--ops-muted)]' : 'text-muted-foreground',
                )}
              >
                {item.target}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
