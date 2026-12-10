import { useEffect, useRef, useState } from 'react'
import { useAuraMotion } from '@/components/aura/MotionProvider'

interface AnimatedCounterProps {
  value: number
  prefix?: string
  suffix?: string
  decimals?: number
  durationMs?: number
  className?: string
}

export function AnimatedCounter({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  durationMs = 520,
  className = '',
}: AnimatedCounterProps) {
  const { isReducedMotion } = useAuraMotion()
  const [displayValue, setDisplayValue] = useState(value)
  const prevValueRef = useRef(value)
  const initializedRef = useRef(false)

  useEffect(() => {
    if (isReducedMotion) {
      prevValueRef.current = value
      initializedRef.current = true
      return
    }

    const from = initializedRef.current ? prevValueRef.current : 0
    initializedRef.current = true

    if (from === value) return

    let rafId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = from + (value - from) * eased
      setDisplayValue(current)
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        prevValueRef.current = value
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      prevValueRef.current = value
    }
  }, [value, durationMs, isReducedMotion])

  const shown = isReducedMotion ? value : displayValue
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(decimals > 0 ? shown : Math.round(shown))

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
