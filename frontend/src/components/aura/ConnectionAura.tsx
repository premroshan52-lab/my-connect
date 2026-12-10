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
  { label: string; color: string; ringColor: string }
> = {
  active_call: {
    label: 'Active Call',
    color: 'var(--aura-mint)',
    ringColor: 'rgba(22, 184, 166, 0.35)',
  },
  connected: {
    label: 'Connected',
    color: 'var(--primary)',
    ringColor: 'rgba(101, 88, 232, 0.28)',
  },
  waiting: {
    label: 'Waiting',
    color: 'var(--aura-amber)',
    ringColor: 'rgba(245, 184, 91, 0.3)',
  },
  disconnected: {
    label: 'Disconnected',
    color: 'var(--aura-coral)',
    ringColor: 'rgba(239, 119, 125, 0.3)',
  },
}

export function ConnectionAura({
  branches,
  employees,
  telephony,
  selectedBranchId,
  onSelectBranch,
  isDemoMode = true,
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
  const baseRadius = compact ? 105 : 132

  const activeFocusId = hoveredBranchId ?? selectedBranchId ?? branches[0]?.id ?? null

  const nodes = useMemo(() => {
    return branches.map((branch, idx) => {
      const angleRad =
        ((branch.coordinates?.angleDeg ?? idx * (360 / Math.max(1, branches.length)) - 90) *
          Math.PI) /
        180
      const dist = baseRadius * (branch.coordinates?.distanceRatio ?? 1)
      const x = cx + Math.cos(angleRad) * dist * 1.18
      const y = cy + Math.sin(angleRad) * dist * 0.88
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

      // Curved quadratic path control point for subtle organic geometry
      const midX = (cx + x) / 2
      const midY = (cy + y) / 2
      const perpX = -(y - cy) * 0.12
      const perpY = (x - cx) * 0.12
      const pathD = `M ${cx} ${cy} Q ${midX + perpX} ${midY + perpY} ${x} ${y}`

      return {
        branch,
        x,
        y,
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
      {/* Header Bar */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3',
          isDarkOps ? 'border-[var(--ops-border)]' : 'border-border',
        )}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-surface text-accent-foreground">
            <Radio className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-semibold">Connection Aura Topology</h3>
              {isDemoMode && (
                <span className="rounded-full border border-border/70 bg-surface-muted/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  Simulated Live Telemetry
                </span>
              )}
            </div>
            <p className={cn('text-[11px]', isDarkOps ? 'text-[var(--ops-muted)]' : 'text-muted-foreground')}>
              {telephony.providerName} &middot; {telephony.latencyMs}ms SIP RTT &middot; 2 Virtual DID Slots
            </p>
          </div>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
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
      <div className="relative flex flex-1 items-center justify-center px-2 py-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full max-w-[600px] select-none"
          role="img"
          aria-label="MY CONNECT Central PBX and Branch Connectivity Network"
        >
          <defs>
            <radialGradient id="auraHubGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Orbital Guide Rings */}
          <circle cx={cx} cy={cy} r={baseRadius * 1.15} fill="url(#auraHubGlow)" />
          <ellipse
            cx={cx}
            cy={cy}
            rx={baseRadius * 1.18}
            ry={baseRadius * 0.88}
            fill="none"
            stroke={isDarkOps ? 'rgba(255,255,255,0.08)' : 'var(--border)'}
            strokeDasharray="4 6"
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx={baseRadius * 0.65}
            ry={baseRadius * 0.48}
            fill="none"
            stroke={isDarkOps ? 'rgba(255,255,255,0.05)' : 'var(--border)'}
            strokeOpacity="0.65"
          />

          {/* Branch Connections & State-Driven Signal Particles */}
          {nodes.map(({ branch, pathD, derivedState, activeCalls }) => {
            const meta = STATE_META[derivedState]
            const isSelected = selectedNode?.branch.id === branch.id
            const isFlowing = canAnimate && (derivedState === 'active_call' || derivedState === 'connected')

            return (
              <g key={`edge-${branch.id}`}>
                <path
                  id={`aura-path-${branch.id}`}
                  d={pathD}
                  fill="none"
                  stroke={meta.color}
                  strokeWidth={isSelected ? 2.4 : 1.5}
                  strokeOpacity={derivedState === 'disconnected' ? 0.35 : isSelected ? 0.85 : 0.48}
                  strokeDasharray={derivedState === 'disconnected' ? '5 5' : undefined}
                />

                {/* Outgoing & Incoming Signal Particles strictly for active/connected branches */}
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

          {/* Extension Satellite Nodes around the Selected Branch */}
          {selectedNode &&
            selectedNode.branchEmployees.slice(0, 6).map((emp, idx, arr) => {
              const stepAngle = ((idx - (arr.length - 1) / 2) * 34 * Math.PI) / 180
              const baseAngle = Math.atan2(selectedNode.y - cy, selectedNode.x - cx)
              const extAngle = baseAngle + stepAngle
              const ex = selectedNode.x + Math.cos(extAngle) * 44
              const ey = selectedNode.y + Math.sin(extAngle) * 44
              const empColor =
                emp.status === 'on_call'
                  ? 'var(--aura-mint)'
                  : emp.status === 'online'
                    ? 'var(--primary)'
                    : emp.status === 'away'
                      ? 'var(--aura-amber)'
                      : 'var(--muted-foreground)'

              return (
                <g key={emp.id}>
                  <line
                    x1={selectedNode.x}
                    y1={selectedNode.y}
                    x2={ex}
                    y2={ey}
                    stroke={empColor}
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={ex}
                    cy={ey}
                    r="9"
                    fill={isDarkOps ? 'var(--ops-surface-elevated)' : 'var(--surface-elevated)'}
                    stroke={empColor}
                    strokeWidth="1.5"
                  />
                  <text
                    x={ex}
                    y={ey + 3}
                    textAnchor="middle"
                    fontSize="7.5"
                    fontFamily="var(--font-mono)"
                    fill={isDarkOps ? '#F1F3F8' : 'var(--foreground)'}
                  >
                    {emp.extension}
                  </text>
                </g>
              )
            })}

          {/* Central PBX Node */}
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
              r="29"
              fill={isDarkOps ? 'var(--ops-surface-elevated)' : 'var(--surface)'}
              stroke="var(--primary)"
              strokeWidth="2.2"
            />
            <text
              x={cx}
              y={cy - 3}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="var(--font-display)"
              fill={isDarkOps ? '#F1F3F8' : 'var(--foreground)'}
            >
              CENTRAL
            </text>
            <text
              x={cx}
              y={cy + 9}
              textAnchor="middle"
              fontSize="8"
              fontFamily="var(--font-mono)"
              fill="var(--primary)"
            >
              PBX CORE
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
                aria-label={`Select branch ${branch.name}, status ${meta.label}`}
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
                    <animate attributeName="r" values="18;29" dur="2s" repeatCount="indefinite" />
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
                  fontFamily="var(--font-mono)"
                  fill={isDarkOps ? '#F1F3F8' : 'var(--foreground)'}
                >
                  {branch.code}
                </text>

                {/* Branch Label Pill */}
                <text
                  x={x}
                  y={y + 32}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                  fill={isDarkOps ? '#D4DAE6' : 'var(--foreground)'}
                >
                  {branch.city}
                </text>

                {activeCalls > 0 && (
                  <g transform={`translate(${x + 12}, ${y - 14})`}>
                    <circle r="7.5" fill="var(--aura-mint)" />
                    <text
                      y="2.5"
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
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

      {/* Selected Branch Quick Telemetry Footer */}
      {selectedNode && (
        <motion.div
          key={selectedNode.branch.id}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springTransition}
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 text-xs',
            isDarkOps
              ? 'border-[var(--ops-border)] bg-[var(--ops-surface-elevated)]/70'
              : 'border-border bg-surface-muted/45',
          )}
        >
          <div className="flex items-center gap-2.5">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            <span className="font-semibold">{selectedNode.branch.name}</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              Slot #{selectedNode.branch.virtualNumberSlot} (
              {telephony.virtualSlots[selectedNode.branch.virtualNumberSlot - 1]?.didNumber})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Activity className="h-3.5 w-3.5 text-success" />
              {selectedNode.onlineCount}/{selectedNode.branch.totalAgents} Online
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <PhoneOutgoing className="h-3.5 w-3.5 text-primary" />
              {selectedNode.activeCalls} Active Calls
            </span>
            {selectedNode.derivedState === 'disconnected' ? (
              <span className="inline-flex items-center gap-1 text-danger">
                <WifiOff className="h-3.5 w-3.5" /> Link Offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-success">
                <PhoneIncoming className="h-3.5 w-3.5" /> {selectedNode.branch.avgResponseSec}s Avg
                Answer
              </span>
            )}
            {onSelectBranch && (
              <button
                type="button"
                onClick={() => onSelectBranch(selectedNode.branch)}
                className="font-medium text-primary hover:underline"
              >
                Inspect Branch &rarr;
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  )
}
