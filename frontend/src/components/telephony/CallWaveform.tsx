import { useEffect, useState } from 'react'
import { useAuraMotion } from '@/components/aura/MotionProvider'
import { cn } from '@/lib/utils'

interface CallWaveformProps {
  active: boolean
  paused?: boolean
  muted?: boolean
  isDemoMode?: boolean
  bars?: number
  className?: string
}

export function CallWaveform({
  active,
  paused = false,
  muted = false,
  isDemoMode = true,
  bars = 20,
  className,
}: CallWaveformProps) {
  const { isReducedMotion, isPageVisible } = useAuraMotion()
  const isAnimating = active && !paused && !muted && !isReducedMotion && isPageVisible
  const [levels, setLevels] = useState<number[]>(() =>
    Array.from({ length: bars }, (_, i) => 0.25 + ((i * 7) % 5) * 0.12),
  )

  useEffect(() => {
    if (!isAnimating) return

    const timer = window.setInterval(() => {
      setLevels((prev) =>
        prev.map((_, idx) => {
          const phase = Date.now() / 220 + idx * 0.65
          const wave = (Math.sin(phase) + 1) / 2
          const secondary = (Math.cos(phase * 0.6) + 1) / 2
          return 0.18 + wave * 0.55 + secondary * 0.22
        }),
      )
    }, 110)

    return () => window.clearInterval(timer)
  }, [isAnimating])

  const renderedLevels = isAnimating ? levels : Array.from({ length: bars }, () => 0.14)

  return (
    <div className={cn('flex flex-col items-center gap-1.5', className)}>
      <div
        className="flex h-10 items-center justify-center gap-1"
        role="img"
        aria-label={muted ? 'Microphone muted' : paused ? 'Call on hold' : 'Voice audio level'}
      >
        {renderedLevels.map((lvl, idx) => (
          <span
            key={idx}
            className={cn(
              'w-1 rounded-full transition-[height] duration-150 ease-out',
              muted || paused ? 'bg-muted-foreground/35' : 'bg-success',
            )}
            style={{
              height: `${Math.round(lvl * 34)}px`,
            }}
          />
        ))}
      </div>
      {isDemoMode && (
        <span className="text-[10px] text-muted-foreground">
          {muted ? 'Mic muted' : paused ? 'Audio paused (Hold)' : 'Simulated SIP audio stream'}
        </span>
      )}
    </div>
  )
}
