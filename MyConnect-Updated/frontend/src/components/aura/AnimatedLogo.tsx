import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { motion } from 'motion/react'
import { useAuraMotion } from './MotionProvider'
import { AURA_EASE } from '@/lib/motion'

interface AnimatedLogoProps {
  onComplete?: () => void
  skippable?: boolean
  compact?: boolean
}

export function AnimatedLogo({
  onComplete,
  skippable = true,
  compact = false,
}: AnimatedLogoProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const { isReducedMotion } = useAuraMotion()

  useEffect(() => {
    if (isReducedMotion) {
      const t = window.setTimeout(() => onComplete?.(), 350)
      return () => window.clearTimeout(t)
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          if (onComplete) {
            window.setTimeout(onComplete, 220)
          }
        },
      })

      tl.fromTo(
        '.aura-orbit-ring',
        { scale: 0.72, opacity: 0, transformOrigin: '50% 50%' },
        { scale: 1, opacity: 1, duration: 0.45, stagger: 0.08 },
      )
        .fromTo(
          '.aura-m-path',
          { strokeDashoffset: 120, opacity: 0.2 },
          { strokeDashoffset: 0, opacity: 1, duration: 0.52 },
          '-=0.25',
        )
        .fromTo(
          '.aura-node-dot',
          { scale: 0, opacity: 0, transformOrigin: '50% 50%' },
          { scale: 1, opacity: 1, duration: 0.3, stagger: 0.06, ease: 'back.out(1.7)' },
          '-=0.28',
        )
        .fromTo(
          '.aura-wordmark',
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.32 },
          '-=0.18',
        )
    }, containerRef)

    return () => ctx.revert()
  }, [isReducedMotion, onComplete])

  if (compact) {
    return (
      <div ref={containerRef} className="inline-flex flex-col items-center gap-3">
        <svg width="52" height="52" viewBox="0 0 48 48" fill="none" aria-label="Loading myconnect">
          <ellipse
            className="aura-orbit-ring"
            cx="24"
            cy="24"
            rx="19"
            ry="10.5"
            transform="rotate(-24 24 24)"
            stroke="var(--aura-iris)"
            strokeOpacity="0.45"
            strokeWidth="1.6"
          />
          <ellipse
            className="aura-orbit-ring"
            cx="24"
            cy="24"
            rx="19"
            ry="10.5"
            transform="rotate(24 24 24)"
            stroke="var(--aura-mint)"
            strokeOpacity="0.45"
            strokeWidth="1.6"
          />
          <path
            className="aura-m-path"
            d="M12.5 34V17C12.5 15.5 14.3 14.7 15.4 15.7L24 24.2L32.6 15.7C33.7 14.7 35.5 15.5 35.5 17V34"
            stroke="var(--foreground)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="120"
          />
          <circle className="aura-node-dot" cx="12.5" cy="16" r="3.6" fill="var(--aura-iris)" />
          <circle className="aura-node-dot" cx="35.5" cy="16" r="3.6" fill="var(--aura-mint)" />
          <circle className="aura-node-dot" cx="24" cy="24.2" r="3.1" fill="var(--foreground)" />
        </svg>
        <span className="aura-wordmark font-display text-sm font-bold tracking-tight text-foreground">
          myconnect<span className="text-primary">.</span>
        </span>
      </div>
    )
  }

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35, ease: AURA_EASE } }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background px-6"
    >
      <div className="flex flex-col items-center text-center">
        <svg width="88" height="88" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <ellipse
            className="aura-orbit-ring"
            cx="24"
            cy="24"
            rx="19"
            ry="10.5"
            transform="rotate(-24 24 24)"
            stroke="var(--aura-iris)"
            strokeOpacity="0.48"
            strokeWidth="1.5"
          />
          <ellipse
            className="aura-orbit-ring"
            cx="24"
            cy="24"
            rx="19"
            ry="10.5"
            transform="rotate(24 24 24)"
            stroke="var(--aura-mint)"
            strokeOpacity="0.48"
            strokeWidth="1.5"
          />
          <path
            className="aura-m-path"
            d="M12.5 34V17C12.5 15.5 14.3 14.7 15.4 15.7L24 24.2L32.6 15.7C33.7 14.7 35.5 15.5 35.5 17V34"
            stroke="var(--foreground)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="120"
          />
          <circle className="aura-node-dot" cx="12.5" cy="16" r="3.8" fill="var(--aura-iris)" />
          <circle className="aura-node-dot" cx="35.5" cy="16" r="3.8" fill="var(--aura-mint)" />
          <circle className="aura-node-dot" cx="24" cy="24.2" r="3.2" fill="var(--foreground)" />
          <circle className="aura-node-dot" cx="12.5" cy="34" r="2.2" fill="var(--aura-iris)" />
          <circle className="aura-node-dot" cx="35.5" cy="34" r="2.2" fill="var(--aura-mint)" />
        </svg>

        <div className="aura-wordmark mt-4 flex flex-col items-center">
          <span className="font-display text-3xl font-extrabold tracking-[-0.03em] text-foreground">
            myconnect<span className="text-primary">.</span>
          </span>
          <span className="mt-1.5 text-xs font-medium tracking-wide text-muted-foreground">
            One Network. Every Connection.
          </span>
        </div>
      </div>

      {skippable && onComplete && (
        <button
          type="button"
          onClick={onComplete}
          className="mt-10 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Skip intro
        </button>
      )}
    </motion.div>
  )
}
