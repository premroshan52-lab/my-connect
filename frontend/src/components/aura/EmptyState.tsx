import React from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  variant?: 'leads' | 'followups' | 'notifications' | 'calls' | 'generic'
  title: string
  description: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  variant = 'generic',
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed bg-surface/60 px-6 py-12 text-center',
        className,
      )}
    >
      {/* Connected-Node Brand SVG Illustrations */}
      <svg
        width="120"
        height="84"
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="mb-4"
      >
        {variant === 'leads' && (
          <>
            <path
              d="M20 58 C42 58, 46 26, 66 26 C84 26, 86 44, 102 44"
              stroke="var(--border)"
              strokeWidth="2.5"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
            <circle cx="20" cy="58" r="7" fill="var(--accent-surface)" stroke="var(--primary)" strokeWidth="2" />
            <circle cx="66" cy="26" r="6" fill="var(--surface)" stroke="var(--muted-foreground)" strokeWidth="2" strokeDasharray="3 3" />
            <circle cx="102" cy="44" r="8" fill="var(--success-surface)" stroke="var(--success)" strokeWidth="2" />
            <path d="M99 44h6M102 41v6" stroke="var(--success)" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}

        {variant === 'followups' && (
          <>
            <rect x="26" y="16" width="68" height="52" rx="12" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" />
            <path d="M26 30h68" stroke="var(--border)" strokeWidth="2" />
            <circle cx="42" cy="23" r="2.5" fill="var(--primary)" />
            <circle cx="78" cy="23" r="2.5" fill="var(--aura-mint)" />
            <path
              d="M49 49l7 7 15-15"
              stroke="var(--success)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {(variant === 'notifications' || variant === 'calls' || variant === 'generic') && (
          <>
            <ellipse
              cx="60"
              cy="42"
              rx="42"
              ry="18"
              transform="rotate(-12 60 42)"
              stroke="var(--primary)"
              strokeOpacity="0.24"
              strokeWidth="1.6"
            />
            <ellipse
              cx="60"
              cy="42"
              rx="42"
              ry="18"
              transform="rotate(14 60 42)"
              stroke="var(--aura-mint)"
              strokeOpacity="0.24"
              strokeWidth="1.6"
            />
            <circle cx="32" cy="36" r="5.5" fill="var(--accent-surface)" stroke="var(--primary)" strokeWidth="2" />
            <circle cx="60" cy="42" r="9" fill="var(--surface)" stroke="var(--foreground)" strokeOpacity="0.25" strokeWidth="2" />
            <circle cx="88" cy="48" r="5.5" fill="var(--success-surface)" stroke="var(--success)" strokeWidth="2" />
          </>
        )}
      </svg>

      <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
