import React from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { springTransition } from '@/lib/motion'

export interface AnimatedTabItem<T extends string> {
  id: T
  label: string
  icon?: React.ReactNode
  badge?: string | number
}

interface AnimatedTabsProps<T extends string> {
  items: AnimatedTabItem<T>[]
  value: T
  onChange: (value: T) => void
  layoutId?: string
  size?: 'sm' | 'md'
  className?: string
}

export function AnimatedTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId = 'aura-tabs-indicator',
  size = 'md',
  className,
}: AnimatedTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-xl border bg-surface-muted/70 p-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg font-medium transition-colors select-none',
              size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm',
              active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={springTransition}
                className="absolute inset-0 rounded-lg bg-surface shadow-xs ring-1 ring-border/70"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none',
                    active
                      ? 'bg-accent-surface text-accent-foreground'
                      : 'bg-border/60 text-muted-foreground',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
