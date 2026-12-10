import { cn } from '@/lib/utils'

interface AuraLogoProps {
  variant?: 'full' | 'compact' | 'wordmark'
  tone?: 'auto' | 'light' | 'dark'
  size?: 'sm' | 'md' | 'lg'
  showTagline?: boolean
  className?: string
}

const SIZE_MAP = {
  sm: { icon: 28, text: 'text-[17px]', sub: 'text-[10px]' },
  md: { icon: 34, text: 'text-[20px]', sub: 'text-[11px]' },
  lg: { icon: 42, text: 'text-[24px]', sub: 'text-[12px]' },
}

export function AuraLogo({
  variant = 'full',
  tone = 'auto',
  size = 'md',
  showTagline = false,
  className,
}: AuraLogoProps) {
  const dims = SIZE_MAP[size]
  const strokeColor =
    tone === 'dark'
      ? '#F1F3F8'
      : tone === 'light'
        ? '#151922'
        : 'var(--foreground)'

  const textColorClass =
    tone === 'dark'
      ? 'text-[#F1F3F8]'
      : tone === 'light'
        ? 'text-[#151922]'
        : 'text-foreground'

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      {variant !== 'wordmark' && (
        <svg
          width={dims.icon}
          height={dims.icon}
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Two intersecting orbital connection rings */}
          <ellipse
            cx="24"
            cy="24"
            rx="19"
            ry="10.5"
            transform="rotate(-24 24 24)"
            stroke="var(--aura-iris)"
            strokeOpacity="0.42"
            strokeWidth="1.6"
          />
          <ellipse
            cx="24"
            cy="24"
            rx="19"
            ry="10.5"
            transform="rotate(24 24 24)"
            stroke="var(--aura-mint)"
            strokeOpacity="0.42"
            strokeWidth="1.6"
          />

          {/* Abstract M formed by connected communication paths */}
          <path
            d="M12.5 34V17C12.5 15.5 14.3 14.7 15.4 15.7L24 24.2L32.6 15.7C33.7 14.7 35.5 15.5 35.5 17V34"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Orbital communication nodes */}
          <circle cx="12.5" cy="16" r="3.6" fill="var(--aura-iris)" />
          <circle cx="35.5" cy="16" r="3.6" fill="var(--aura-mint)" />
          <circle cx="24" cy="24.2" r="3.1" fill={strokeColor} />
          <circle cx="12.5" cy="34" r="2.2" fill="var(--aura-iris)" fillOpacity="0.8" />
          <circle cx="35.5" cy="34" r="2.2" fill="var(--aura-mint)" fillOpacity="0.8" />
        </svg>
      )}

      {variant !== 'compact' && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-display font-extrabold tracking-[-0.03em]',
              dims.text,
              textColorClass,
            )}
          >
            myconnect<span className="text-primary">.</span>
          </span>
          {showTagline && (
            <span className={cn('mt-1 font-medium text-muted-foreground', dims.sub)}>
              One Network. Every Connection.
            </span>
          )}
        </div>
      )}
    </div>
  )
}
