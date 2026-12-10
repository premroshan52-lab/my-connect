import { useMemo, useState } from 'react'
import {
  Activity,
  Building2,
  PhoneIncoming,
  PhoneOutgoing,
  Radio,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { ConnectionAura } from '@/components/aura/ConnectionAura'
import { ActivityTimeline } from '@/components/ui/ActivityTimeline'
import { LiveStatus } from '@/components/ui/LiveStatus'
import { SlideDrawer } from '@/components/ui/SlideDrawer'
import { AnimatedCounter } from '@/components/ui/AnimatedCounter'
import { cn, getInitials } from '@/lib/utils'
import type { Branch } from '@/types/erp'

export function OperationsCenterPage() {
  const {
    visibleBranches,
    visibleEmployees,
    visibleCalls,
    visibleLeads,
    visibleActivityLogs,
    telephony,
    isDemoMode,
    triggerSimulatedIncomingCall,
  } = useAppStore()

  const [inspectedBranch, setInspectedBranch] = useState<Branch | null>(null)

  const onCallAgents = useMemo(
    () => visibleEmployees.filter((e) => e.status === 'on_call'),
    [visibleEmployees],
  )
  const onlineAgents = useMemo(
    () => visibleEmployees.filter((e) => e.status === 'online'),
    [visibleEmployees],
  )
  const queuedLeads = useMemo(
    () => visibleLeads.filter((l) => l.stage === 'new' || l.stage === 'follow_up'),
    [visibleLeads],
  )

  const inboundCount = visibleCalls.filter((c) => c.direction === 'inbound').length
  const outboundCount = visibleCalls.filter((c) => c.direction === 'outbound').length

  return (
    <AnimatedPage className="space-y-4">
      {/* Dark Operational Command Surface */}
      <div className="rounded-3xl border border-[var(--ops-border)] bg-[var(--ops-surface)] p-4 text-[var(--ops-foreground)] shadow-[var(--shadow-float)] sm:p-6">
        {/* Top Ops Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ops-border)] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <LiveStatus
                label={telephony.healthStatus === 'healthy' ? 'PBX Core Healthy' : 'PBX Degraded'}
                tone={telephony.healthStatus === 'healthy' ? 'success' : 'warning'}
                mono={`${telephony.latencyMs}ms`}
              />
              <span className="rounded-full border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--ops-muted)]">
                {telephony.codec} &middot; {telephony.recordingEncryption}
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight">
              Live Operations Control Center
            </h1>
            <p className="text-xs text-[var(--ops-muted)]">
              Real-time telephony trunk telemetry, active SIP sessions, and branch connectivity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={triggerSimulatedIncomingCall}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] px-3.5 text-xs font-medium text-[var(--ops-foreground)] transition-colors hover:border-primary"
            >
              <PhoneIncoming className="h-3.5 w-3.5 text-success" />
              Simulate Inbound Ring
            </button>
          </div>
        </div>

        {/* Operational KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--ops-muted)]">
              <span>Active Conversations</span>
              <Radio className="h-4 w-4 text-success" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold tabular-nums">
              <AnimatedCounter value={onCallAgents.length} />
            </div>
            <p className="mt-1 text-[11px] text-[var(--ops-muted)]">
              {onlineAgents.length} extensions standing by
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--ops-muted)]">
              <span>Call Queue Depth</span>
              <Activity className="h-4 w-4 text-warning" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold tabular-nums">
              <AnimatedCounter value={queuedLeads.length} />
            </div>
            <p className="mt-1 text-[11px] text-[var(--ops-muted)]">
              Priority callbacks &amp; inbound leads
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--ops-muted)]">
              <span>Inbound / Outbound</span>
              <PhoneOutgoing className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 flex items-baseline gap-2 font-display text-2xl font-bold tabular-nums">
              <span>{inboundCount}</span>
              <span className="text-sm font-normal text-[var(--ops-muted)]">/</span>
              <span>{outboundCount}</span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--ops-muted)]">
              Routed across 2 central DID slots
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--ops-muted)]">
              <span>Provider Health</span>
              <Server className="h-4 w-4 text-success" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-success">99.98%</div>
            <p className="mt-1 font-mono text-[11px] text-[var(--ops-muted)]">
              {telephony.sipDomain}
            </p>
          </div>
        </div>

        {/* Main Ops Split: Signature ConnectionAura + Agent & Queue Monitor */}
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <ConnectionAura
              branches={visibleBranches}
              employees={visibleEmployees}
              telephony={telephony}
              selectedBranchId={inspectedBranch?.id}
              onSelectBranch={(b) => setInspectedBranch(b)}
              isDemoMode={isDemoMode}
              surfaceTone="ops-dark"
            />
          </div>

          <div className="space-y-4 xl:col-span-5">
            {/* Dual Virtual Slot Telemetry */}
            <div className="rounded-2xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold">Central Virtual Slots (2/2)</h2>
                <ShieldCheck className="h-4 w-4 text-success" />
              </div>
              <div className="space-y-2.5">
                {telephony.virtualSlots.map((slot) => {
                  const pct = Math.round((slot.concurrentChannels / slot.maxChannels) * 100)
                  return (
                    <div
                      key={slot.slot}
                      className="rounded-xl border border-[var(--ops-border)] bg-[var(--ops-surface)] p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold">{slot.label}</span>
                        <span className="rounded-full bg-success-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-success-foreground">
                          {slot.status}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[var(--ops-muted)]">
                        <span>{slot.didNumber}</span>
                        <span>
                          {slot.concurrentChannels}/{slot.maxChannels} channels ({pct}%)
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--ops-border)]">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Live Activity Feed */}
            <div className="rounded-2xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] p-4">
              <h2 className="mb-3 font-display text-sm font-semibold">Live Event Stream</h2>
              <ActivityTimeline items={visibleActivityLogs} maxItems={5} surfaceTone="ops-dark" />
            </div>
          </div>
        </div>

        {/* Agent Presence Grid */}
        <div className="mt-4 rounded-2xl border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-semibold">
                Live Agent Desk ({visibleEmployees.length})
              </h2>
            </div>
            <span className="text-[11px] text-[var(--ops-muted)]">
              Inactive agents remain calm without continuous animation
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleEmployees.map((emp) => {
              const branch = visibleBranches.find((b) => b.id === emp.branchId)
              return (
                <div
                  key={emp.id}
                  className={cn(
                    'flex items-center justify-between rounded-xl border p-3 transition-colors',
                    emp.status === 'on_call'
                      ? 'border-success/45 bg-success/10'
                      : 'border-[var(--ops-border)] bg-[var(--ops-surface)]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/25 text-xs font-bold text-[#C4BCFF]">
                      {getInitials(emp.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{emp.name}</p>
                      <p className="truncate font-mono text-[10px] text-[var(--ops-muted)]">
                        #{emp.extension} &middot; {branch?.code ?? 'CORE'}
                      </p>
                      {emp.currentCallCustomer && (
                        <p className="truncate text-[10px] text-success">
                          On call: {emp.currentCallCustomer}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                      emp.status === 'on_call' && 'bg-success text-white',
                      emp.status === 'online' && 'bg-primary/25 text-[#C4BCFF]',
                      emp.status === 'away' && 'bg-warning/20 text-warning',
                      emp.status === 'offline' && 'bg-white/10 text-[var(--ops-muted)]',
                    )}
                  >
                    {emp.status.replace('_', ' ')}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Branch Inspection SlideDrawer */}
      <SlideDrawer
        open={Boolean(inspectedBranch)}
        onClose={() => setInspectedBranch(null)}
        title={inspectedBranch?.name ?? ''}
        subtitle={
          inspectedBranch
            ? `${inspectedBranch.city} (${inspectedBranch.region}) · Managed by ${inspectedBranch.managerName}`
            : ''
        }
      >
        {inspectedBranch && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border bg-surface-muted/45 p-3.5">
                <p className="text-[11px] text-muted-foreground">Active Agents</p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums">
                  {inspectedBranch.activeAgents} / {inspectedBranch.totalAgents}
                </p>
              </div>
              <div className="rounded-xl border bg-surface-muted/45 p-3.5">
                <p className="text-[11px] text-muted-foreground">Virtual Number Slot</p>
                <p className="mt-1 font-mono text-sm font-semibold text-primary">
                  Slot #{inspectedBranch.virtualNumberSlot}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {telephony.virtualSlots[inspectedBranch.virtualNumberSlot - 1]?.didNumber}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" /> Assigned Extensions
              </h4>
              <div className="space-y-2">
                {visibleEmployees
                  .filter((e) => e.branchId === inspectedBranch.id)
                  .map((emp) => (
                    <div
                      key={emp.id}
                      className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{emp.name}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Extension {emp.extension} &middot; {emp.callsToday} calls today
                        </p>
                      </div>
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] capitalize">
                        {emp.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </SlideDrawer>
    </AnimatedPage>
  )
}
