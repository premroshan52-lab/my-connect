import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Activity, Building2, PhoneIncoming, PhoneOutgoing, Radio, WifiOff } from 'lucide-react'
import { useAuraMotion } from './MotionProvider'
import { cn } from '@/lib/utils'
import { springTransition } from '@/lib/motion'
import type { Branch, ConnectionState, Employee, TelephonyProviderConfig } from '@/types/erp'

interface ConnectionAuraProps {
  branches: Branch[]
  employees: Employee[]
  telephony: TelephonyProviderConfig
  selectedBranchId?: string | null
  onSelectBranch?: (branch: Branch) => void
  isDemoMode?: boolean
  surfaceTone?: 'default' | 'ops-dark'
  compact?: boolean
  className?: string
}

const STATE_META: Record<
  ConnectionState,
  { label: string; color: string }
> = {
  active_call: {
    label: 'Active call',
    color: 'var(--aura-mint)',
  },
  connected: {
    label: 'Connected',
    color: 'var(--primary)',
  },
  waiting: {
    label: 'Waiting',
    color: 'var(--aura-amber)',
  },
  disconnected: {
    label: 'Disconnected',
    color: 'var(--aura-coral)',
  },
}

export function ConnectionAura({
  branches,
  employees,
  telephony,
  selectedBranchId,
  onSelectBranch,
  isDemoMode = false,
  surfaceTone = 'default',
  compact = false,
  className,
}: ConnectionAuraProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(true)
  const [hoveredBranchId, setHoveredBranchId] = useState<string | null>(null)
  const { isReducedMotion, isPageVisible } = useAuraMotion()

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true)
      },
      { threshold: 0.1 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const canAnimate = !isReducedMotion && isPageVisible && inView

  const width = 560
  const height = compact ? 310 : 380
  const cx = width / 2
  const cy = height / 2
  const baseRadius = compact ? 102 : 128

  const activeFocusId = hoveredBranchId ?? selectedBranchId ?? branches[0]?.id ?? null

  const nodes = useMemo(() => {
    const count = Math.max(1, branches.length)
    return branches.map((branch, idx) => {
      // Even collision-free angular distribution around center
      const angleDeg = -90 + (360 / count) * idx
      const angleRad = (angleDeg * Math.PI) / 180
      const x = cx + Math.cos(angleRad) * baseRadius * 1.24
      const y = cy + Math.sin(angleRad) * baseRadius * 0.84
      const branchEmployees = employees.filter((e) => e.branchId === branch.id)
      const activeCalls = branchEmployees.filter((e) => e.status === 'on_call').length
      const onlineCount = branchEmployees.filter(
        (e) => e.status === 'online' || e.status === 'on_call',
      ).length

      const derivedState: ConnectionState =
        branch.connectionState === 'disconnected'
          ? 'disconnected'
          : activeCalls > 0
            ? 'active_call'
            : onlineCount > 0
              ? 'connected'
              : 'waiting'

      const midX = (cx + x) / 2
      const midY = (cy + y) / 2
      const perpX = -(y - cy) * 0.1
      const perpY = (x - cx) * 0.1
      const pathD = `M ${cx} ${cy} Q ${midX + perpX} ${midY + perpY} ${x} ${y}`

      return {
        branch,
        x,
        y,
        angleRad,
        pathD,
        derivedState,
        branchEmployees,
        activeCalls,
        onlineCount,
      }
    })
  }, [branches, employees, baseRadius, cx, cy])

  const selectedNode = nodes.find((n) => n.branch.id === activeFocusId) ?? nodes[0]
  const isDarkOps = surfaceTone === 'ops-dark'

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-2xl border',
        isDarkOps
          ? 'border-[var(--ops-border)] bg-[var(--ops-surface)] text-[var(--ops-foreground)]'
          : 'border-border bg-surface text-foreground',
        className,
      )}
    >
      {/* Header */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5',
          isDarkOps ? 'border-[var(--ops-border)]' : 'border-border',
        )}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-surface text-accent-foreground">
            <Radio className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-semibold leading-tight">Connection topology</h3>
              {isDemoMode && (
                <span className="rounded-full border border-border/70 bg-surface-muted/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Simulation mode
                </span>
              )}
            </div>
            <p className={cn('text-[12px]', isDarkOps ? 'text-[var(--ops-muted)]' : 'text-muted-foreground')}>
              {telephony.providerName} &middot; {telephony.statusLabel ?? '2 central virtual lines'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[12px]">
          {(['active_call', 'connected', 'waiting', 'disconnected'] as ConnectionState[]).map(
            (st) => (
              <span key={st} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: STATE_META[st].color }}
                />
                <span className={isDarkOps ? 'text-[var(--ops-muted)]' : 'text-muted-foreground'}>
                  {STATE_META[st].label}
                </span>
              </span>
            ),
          )}
        </div>
      </div>

      {/* Interactive SVG Topology Canvas */}
      <div className="relative flex flex-1 items-center justify-center px-3 py-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full max-w-[580px] select-none"
          role="img"
          aria-label="MY CONNECT Communication Hub and Branch Network"
        >
          <defs>
            <radialGradient id="auraHubGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx={cx} cy={cy} r={baseRadius * 1.15} fill="url(#auraHubGlow)" />
          <ellipse
            cx={cx}
            cy={cy}
            rx={baseRadius * 1.24}
            ry={baseRadius * 0.84}
            fill="none"
            stroke={isDarkOps ? 'rgba(255,255,255,0.08)' : 'var(--border)'}
            strokeDasharray="4 6"
          />

          {nodes.map(({ branch, pathD, derivedState, activeCalls }) => {
            const meta = STATE_META[derivedState]
            const isSelected = selectedNode?.branch.id === branch.id
            const isFlowing = canAnimate && (derivedState === 'active_call' || derivedState === 'connected')

            return (
              <g key={`edge-${branch.id}`}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={meta.color}
                  strokeWidth={isSelected ? 2.4 : 1.5}
                  strokeOpacity={derivedState === 'disconnected' ? 0.35 : isSelected ? 0.85 : 0.48}
                  strokeDasharray={derivedState === 'disconnected' ? '5 5' : undefined}
                />

                {isFlowing && (
                  <>
                    <circle r={activeCalls > 0 ? 3.5 : 2.5} fill={meta.color}>
                      <animateMotion
                        dur={activeCalls > 0 ? '2.1s' : '3.8s'}
                        repeatCount="indefinite"
                        path={pathD}
                      />
                    </circle>
                    {activeCalls > 0 && (
                      <circle r="2.6" fill="var(--aura-iris)">
                        <animateMotion
                          dur="2.5s"
                          repeatCount="indefinite"
                          keyPoints="1;0"
                          keyTimes="0;1"
                          calcMode="linear"
                          path={pathD}
                        />
                      </circle>
                    )}
                  </>
                )}
              </g>
            )
          })}

          {/* Collision-aware Employee Satellites: placed outward on upper/side arc, never over city label */}
          {selectedNode &&
            (() => {
              const total = selectedNode.branchEmployees.length
              const maxShow = total > 3 ? 2 : total
              const shown = selectedNode.branchEmployees.slice(0, maxShow)
              const extra = total - maxShow
              const outwardAngle = Math.atan2(selectedNode.y - cy, selectedNode.x - cx)
              // Avoid downward angle (+PI/2) where city label sits
              const safeBaseAngle =
                Math.sin(outwardAngle) > 0.45
                  ? selectedNode.x >= cx
                    ? 0
                    : Math.PI
                  : outwardAngle

              const items = [
                ...shown.map((emp) => ({
                  key: emp.id,
                  label: emp.extension,
                  color:
                    emp.status === 'on_call'
                      ? 'var(--aura-mint)'
                      : emp.status === 'online'
                        ? 'var(--primary)'
                        : emp.status === 'away'
                          ? 'var(--aura-amber)'
                          : 'var(--muted-foreground)',
                })),
                ...(extra > 0
                  ? [{ key: 'summary', label: `+${extra}`, color: 'var(--muted-foreground)' }]
                  : []),
              ]

              return items.map((item, idx) => {
                const spread = (idx - (items.length - 1) / 2) * 0.55
                const angle = safeBaseAngle + spread
                const ex = selectedNode.x + Math.cos(angle) * 44
                const ey = selectedNode.y + Math.sin(angle) * 44
                return (
                  <g key={item.key}>
                    <line
                      x1={selectedNode.x}
                      y1={selectedNode.y}
                      x2={ex}
                      y2={ey}
                      stroke={item.color}
                      strokeOpacity="0.45"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx={ex}
                      cy={ey}
                      r="10.5"
                      fill={isDarkOps ? 'var(--ops-surface-elevated)' : 'var(--surface-elevated)'}
                      stroke={item.color}
                      strokeWidth="1.5"
                    />
                    <text
                      x={ex}
                      y={ey + 3}
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="600"
                      fontFamily="var(--font-sans)"
                      fill={isDarkOps ? '#F1F3F8' : 'var(--foreground)'}
                    >
                      {item.label}
                    </text>
                  </g>
                )
              })
            })()}

          {/* Central Communication Hub */}
          <g>
            {canAnimate && (
              <circle
                cx={cx}
                cy={cy}
                r="34"
                fill="none"
                stroke="var(--primary)"
                strokeWidth="1.4"
                strokeOpacity="0.35"
              >
                <animate attributeName="r" values="30;44;30" dur="3.6s" repeatCount="indefinite" />
                <animate
                  attributeName="stroke-opacity"
                  values="0.4;0.05;0.4"
                  dur="3.6s"
                  repeatCount="indefinite"
                />
              </circle>
            )}
            <circle
              cx={cx}
              cy={cy}
              r="31"
              fill={isDarkOps ? 'var(--ops-surface-elevated)' : 'var(--surface)'}
              stroke="var(--primary)"
              strokeWidth="2.2"
            />
            <text
              x={cx}
              y={cy - 2}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fontFamily="var(--font-sans)"
              fill={isDarkOps ? '#F1F3F8' : 'var(--foreground)'}
            >
              Comm
            </text>
            <text
              x={cx}
              y={cy + 9}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fontFamily="var(--font-sans)"
              fill="var(--primary)"
            >
              hub
            </text>
          </g>

          {/* Branch Nodes */}
          {nodes.map(({ branch, x, y, derivedState, activeCalls }) => {
            const meta = STATE_META[derivedState]
            const isSelected = selectedNode?.branch.id === branch.id
            return (
              <g
                key={branch.id}
                role="button"
                tabIndex={0}
                aria-label={`View branch ${branch.name}, status ${meta.label}`}
                onClick={() => onSelectBranch?.(branch)}
                onMouseEnter={() => setHoveredBranchId(branch.id)}
                onMouseLeave={() => setHoveredBranchId(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectBranch?.(branch)
                  }
                }}
                className="cursor-pointer outline-none"
              >
                {canAnimate && derivedState === 'active_call' && (
                  <circle cx={x} cy={y} r="20" fill="none" stroke={meta.color} strokeWidth="1.4">
                    <animate attributeName="r" values="18;28" dur="2s" repeatCount="indefinite" />
                    <animate
                      attributeName="stroke-opacity"
                      values="0.55;0"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}

                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 20 : 17}
                  fill={isDarkOps ? 'var(--ops-surface-elevated)' : 'var(--surface)'}
                  stroke={meta.color}
                  strokeWidth={isSelected ? 2.5 : 1.8}
                />

                <text
                  x={x}
                  y={y + 3.5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="var(--font-sans)"
                  fill={isDarkOps ? '#F1F3F8' : 'var(--foreground)'}
                >
                  {branch.code}
                </text>

                {/* Branch City Label Pill */}
                <rect
                  x={x - 38}
                  y={y + 23}
                  width="76"
                  height="16"
                  rx="8"
                  fill={isDarkOps ? 'var(--ops-surface)' : 'var(--surface)'}
                  fillOpacity="0.9"
                />
                <text
                  x={x}
                  y={y + 34}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                  fill={isDarkOps ? '#E2E8F0' : 'var(--foreground)'}
                >
                  {branch.city}
                </text>

                {activeCalls > 0 && (
                  <g transform={`translate(${x + 13}, ${y - 14})`}>
                    <circle r="7.5" fill="var(--aura-mint)" />
                    <text
                      y="2.5"
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="700"
                      fontFamily="var(--font-sans)"
                      fill="#ffffff"
                    >
                      {activeCalls}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      {/* Selected Branch Telemetry Footer */}
      {selectedNode && (
        <motion.div
          key={selectedNode.branch.id}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springTransition}
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 text-[12px]',
            isDarkOps
              ? 'border-[var(--ops-border)] bg-[var(--ops-surface-elevated)]/70'
              : 'border-border bg-surface-muted/45',
          )}
        >
          <div className="flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            <span className="font-semibold">{selectedNode.branch.name}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Activity className="h-3.5 w-3.5 text-success" />
              {selectedNode.onlineCount}/{selectedNode.branch.totalAgents} available
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <PhoneOutgoing className="h-3.5 w-3.5 text-primary" />
              {selectedNode.activeCalls} active calls
            </span>
            {selectedNode.derivedState === 'disconnected' ? (
              <span className="inline-flex items-center gap-1 text-danger">
                <WifiOff className="h-3.5 w-3.5" /> Offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-success tabular-nums">
                <PhoneIncoming className="h-3.5 w-3.5" /> {selectedNode.branch.avgResponseSec}s average answer time
              </span>
            )}
            {onSelectBranch && (
              <button
                type="button"
                onClick={() => onSelectBranch(selectedNode.branch)}
                className="font-medium text-primary hover:underline"
              >
                View branch &rarr;
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  )
}
