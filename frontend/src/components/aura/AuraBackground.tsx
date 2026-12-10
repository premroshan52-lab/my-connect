import { useEffect, useRef } from 'react'
import { useAuraMotion } from './MotionProvider'
import { useAuraTheme } from './ThemeProvider'

interface AuraBackgroundProps {
  variant?: 'workspace' | 'hero'
  className?: string
}

interface NodeDot {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

export function AuraBackground({ variant = 'workspace', className = '' }: AuraBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { shouldAnimateAmbient } = useAuraMotion()
  const { resolvedTheme } = useAuraTheme()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let rafId = 0

    const nodeCount = variant === 'hero' ? 24 : 14
    const nodes: NodeDot[] = []

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (nodes.length === 0 && width > 0 && height > 0) {
        for (let i = 0; i < nodeCount; i += 1) {
          nodes.push({
            x: ((i * 137.5) % 100) * (width / 100),
            y: ((i * 73.1) % 100) * (height / 100),
            vx: ((i % 2 === 0 ? 1 : -1) * (0.12 + (i % 4) * 0.04)),
            vy: ((i % 3 === 0 ? -1 : 1) * (0.1 + (i % 3) * 0.04)),
            r: 1.5 + (i % 2) * 0.75,
          })
        }
      }
    }

    resize()
    window.addEventListener('resize', resize)

    const primaryStroke =
      resolvedTheme === 'aura-midnight'
        ? 'rgba(154, 141, 255, 0.14)'
        : resolvedTheme === 'aura-zen'
          ? 'rgba(72, 123, 105, 0.13)'
          : 'rgba(101, 88, 232, 0.10)'

    const dotFill =
      resolvedTheme === 'aura-midnight'
        ? 'rgba(31, 209, 189, 0.28)'
        : resolvedTheme === 'aura-zen'
          ? 'rgba(72, 123, 105, 0.25)'
          : 'rgba(101, 88, 232, 0.22)'

    const drawFrame = (step: boolean) => {
      ctx.clearRect(0, 0, width, height)
      const maxDist = variant === 'hero' ? 160 : 140

      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i]
        if (step) {
          n.x += n.vx
          n.y += n.vy
          if (n.x < 0 || n.x > width) n.vx *= -1
          if (n.y < 0 || n.y > height) n.vy *= -1
        }

        for (let j = i + 1; j < nodes.length; j += 1) {
          const m = nodes[j]
          const dx = n.x - m.x
          const dy = n.y - m.y
          const dist = Math.hypot(dx, dy)
          if (dist < maxDist) {
            ctx.beginPath()
            ctx.strokeStyle = primaryStroke
            ctx.lineWidth = 1
            ctx.moveTo(n.x, n.y)
            ctx.lineTo(m.x, m.y)
            ctx.stroke()
          }
        }

        ctx.beginPath()
        ctx.fillStyle = dotFill
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    if (!shouldAnimateAmbient) {
      drawFrame(false)
      return () => {
        window.removeEventListener('resize', resize)
      }
    }

    const loop = () => {
      drawFrame(true)
      rafId = window.requestAnimationFrame(loop)
    }
    rafId = window.requestAnimationFrame(loop)

    return () => {
      window.removeEventListener('resize', resize)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [shouldAnimateAmbient, resolvedTheme, variant])

  return (
    <div className={`pointer-events-none fixed inset-0 overflow-hidden ${className}`} aria-hidden="true">
      {/* Subtle architectural mesh wash */}
      <div
        className="absolute -top-32 left-1/4 h-[420px] w-[520px] rounded-full opacity-[0.08] blur-3xl"
        style={{ background: 'var(--primary)' }}
      />
      <div
        className="absolute bottom-0 right-1/5 h-[360px] w-[460px] rounded-full opacity-[0.06] blur-3xl"
        style={{ background: 'var(--aura-mint)' }}
      />
      <canvas ref={canvasRef} className="h-full w-full opacity-75" />
    </div>
  )
}
