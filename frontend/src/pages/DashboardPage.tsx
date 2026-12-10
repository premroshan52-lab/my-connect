import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Phone,
  PhoneCall,
  Radio,
  TrendingUp,
  Users,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { isBackendConfigured } from '@/services/api'
import { dashboardService } from '@/services/dashboard.service'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { ConnectionAura } from '@/components/aura/ConnectionAura'
import { BentoCard, BentoGrid } from '@/components/ui/BentoGrid'
import { MetricCard } from '@/components/ui/MetricCard'
import { ChartContainer, AuraChartTooltip, type DateRangeOption } from '@/components/ui/ChartContainer'
import { LiveStatus } from '@/components/ui/LiveStatus'
import { ActivityTimeline } from '@/components/ui/ActivityTimeline'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { cn, formatCurrency, formatDateTime, getInitials } from '@/lib/utils'
import type { LeadStage } from '@/types/erp'

const FUNNEL_STAGES: { id: LeadStage; label: string; color: string }[] = [
  { id: 'new', label: 'New leads', color: 'var(--chart-5)' },
  { id: 'contacted', label: 'Contacted', color: 'var(--primary)' },
  { id: 'interested', label: 'Interested', color: 'var(--aura-mint)' },
  { id: 'follow_up', label: 'Follow-up', color: 'var(--warning)' },
  { id: 'converted', label: 'Converted', color: 'var(--success)' },
]

export function DashboardPage() {
  const {
    currentUser,
    permissions,
    visibleBranches,
    visibleEmployees,
    visibleLeads,
    visibleCalls,
    visibleFollowUps,
    visibleActivityLogs,
    selectedBranchFilter,
    telephony,
    isDemoMode,
    setActiveRoute,
    startOutboundCall,
    toggleFollowUpComplete,
    setSelectedLeadForDrawer,
  } = useAppStore()

  const [chartRange, setChartRange] = useState<DateRangeOption>('30d')
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(
    visibleBranches[0]?.id ?? null,
  )
  const [serverOverview, setServerOverview] = useState<Record<string, number | string | null> | null>(null)
  const [serverTrends, setServerTrends] = useState<Array<{ day: string; outbound: number; inbound: number }>>([])
  const [serverBranchPerf, setServerBranchPerf] = useState<
    Array<{ branch_id: string; name: string; code: string; leads_count: number; converted_count: number; conversion_rate: number }>
  >([])

  useEffect(() => {
    if (!isBackendConfigured || !currentUser) return
    const params = {
      range: chartRange,
      branch_id: selectedBranchFilter === 'all' ? undefined : selectedBranchFilter,
    }
    void dashboardService.overview(params).then((d) => setServerOverview(d)).catch(() => {})
    void dashboardService
      .callTrends(params)
      .then((rows) =>
        setServerTrends(
          (rows as Array<{ day: string; outbound: number; inbound: number }>).map((r) => ({
            day: r.day.slice(5),
            outbound: Number(r.outbound),
            inbound: Number(r.inbound),
          })),
        ),
      )
      .catch(() => {})
    void dashboardService
      .branchPerformance()
      .then((rows) => setServerBranchPerf(rows))
      .catch(() => {})
  }, [currentUser, chartRange, selectedBranchFilter, visibleCalls.length, visibleLeads.length])

  const orgCurrency =
    (serverOverview?.currency as string | undefined) ??
    currentUser?.organization?.currency ??
    'INR'

  const metrics = useMemo(() => {
    if (serverOverview) {
      return {
        totalCalls: Number(serverOverview.total_calls ?? 0),
        callsDeltaPct:
          serverOverview.calls_delta_pct !== null && serverOverview.calls_delta_pct !== undefined
            ? Number(serverOverview.calls_delta_pct)
            : null,
        convertedCount: Number(serverOverview.converted_leads ?? 0),
        totalLeads: Number(serverOverview.total_leads ?? 0),
        pipelineValue: Number(serverOverview.active_pipeline_value ?? 0),
        conversionRate: Number(serverOverview.lead_conversion_rate ?? 0),
        activeAgents: Number(serverOverview.available_employees ?? 0),
        totalEmployees: Number(serverOverview.total_employees ?? visibleEmployees.length),
        avgDurationSec: Number(serverOverview.average_call_duration_seconds ?? 0),
        avgAnswerSec: Number(serverOverview.average_answer_time_seconds ?? 0),
      }
    }

    const totalCalls = visibleCalls.length
    const convertedLeads = visibleLeads.filter((l) => l.stage === 'converted')
    const pipelineValue = visibleLeads
      .filter((l) => l.stage !== 'lost')
      .reduce((acc, l) => acc + l.value, 0)
    const conversionRate =
      visibleLeads.length > 0 ? (convertedLeads.length / visibleLeads.length) * 100 : 0
    const activeAgents = visibleEmployees.filter(
      (e) => e.status === 'online' || e.status === 'on_call',
    ).length
    const avgDurationSec =
      totalCalls > 0
        ? Math.round(visibleCalls.reduce((s, c) => s + c.durationSec, 0) / totalCalls)
        : 0

    return {
      totalCalls,
      callsDeltaPct: null as number | null,
      convertedCount: convertedLeads.length,
      totalLeads: visibleLeads.length,
      pipelineValue,
      conversionRate,
      activeAgents,
      totalEmployees: visibleEmployees.length,
      avgDurationSec,
      avgAnswerSec: 0,
    }
  }, [serverOverview, visibleCalls, visibleLeads, visibleEmployees])

  const intelligenceSeries = useMemo(() => {
    if (serverTrends.length > 0) return serverTrends
    // Group actual visibleCalls by date if offline/unconnected
    const grouped = new Map<string, { day: string; outbound: number; inbound: number }>()
    visibleCalls.forEach((c) => {
      const day = c.startedAt.slice(5, 10)
      const entry = grouped.get(day) ?? { day, outbound: 0, inbound: 0 }
      if (c.direction === 'outbound') entry.outbound += 1
      else entry.inbound += 1
      grouped.set(day, entry)
    })
    return Array.from(grouped.values()).sort((a, b) => a.day.localeCompare(b.day))
  }, [serverTrends, visibleCalls])

  const funnelStats = useMemo(() => {
    const maxCount = Math.max(
      1,
      ...FUNNEL_STAGES.map((st) => visibleLeads.filter((l) => l.stage === st.id).length),
    )
    return FUNNEL_STAGES.map((st) => {
      const count = visibleLeads.filter((l) => l.stage === st.id).length
      const value = visibleLeads
        .filter((l) => l.stage === st.id)
        .reduce((sum, l) => sum + l.value, 0)
      return {
        ...st,
        count,
        value,
        widthPct: Math.max(12, Math.round((count / maxCount) * 100)),
      }
    })
  }, [visibleLeads])

  const upcomingFollowUps = useMemo(
    () => visibleFollowUps.filter((f) => f.status !== 'completed').slice(0, 4),
    [visibleFollowUps],
  )

  if (!currentUser) return null

  const firstName = currentUser.name.split(' ')[0]

  return (
    <AnimatedPage className="space-y-4">
      <BentoGrid>
        {/* 1. Welcome Banner (8 cols) */}
        <BentoCard
          span="md:col-span-8"
          className="flex flex-col justify-between bg-gradient-to-br from-surface via-surface to-accent-surface/35"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <LiveStatus
                  label={telephony.statusLabel ?? 'Workspace active'}
                  tone={telephony.serviceStatus === 'configuration_required' ? 'warning' : 'success'}
                  pulse={telephony.serviceStatus === 'calling_available'}
                />
                <span className="text-[12px] text-muted-foreground tabular-nums">
                  Extension {currentUser.extension} &middot;{' '}
                  {permissions.canViewAllBranches ? 'Organization scope' : 'Branch scope'}
                </span>
              </div>
              <h1 className="text-[28px] font-semibold leading-[1.25] tracking-tight text-foreground">
                Overview — {firstName}
              </h1>
              <p className="max-w-xl text-[14px] leading-[1.5] text-muted-foreground">
                <span className="font-semibold text-foreground tabular-nums">
                  {metrics.totalLeads}
                </span>{' '}
                active leads worth{' '}
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCurrency(metrics.pipelineValue, orgCurrency)}
                </span>{' '}
                across{' '}
                <span className="tabular-nums">{visibleBranches.length}</span> branch
                {visibleBranches.length === 1 ? '' : 'es'}.{' '}
                <span className="tabular-nums">{upcomingFollowUps.length}</span> follow-up
                {upcomingFollowUps.length === 1 ? '' : 's'} pending.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PremiumButton
                variant="primary"
                size="md"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => setActiveRoute('crm')}
              >
                Manage leads
              </PremiumButton>
              {permissions.canViewLiveOperations && (
                <PremiumButton
                  variant="outline"
                  size="md"
                  leftIcon={<Radio className="h-4 w-4 text-primary" />}
                  onClick={() => setActiveRoute('operations')}
                >
                  Live operations
                </PremiumButton>
              )}
            </div>
          </div>
        </BentoCard>

        {/* 2. Central Calling Lines Card (4 cols) */}
        <BentoCard span="md:col-span-4" className="flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-foreground">
              Central calling lines
            </span>
            <span className="text-[12px] text-muted-foreground">
              {telephony.providerName}
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {telephony.serviceStatus === 'configuration_required' ||
            telephony.virtualSlots.every((s) => !s.didNumber) ? (
              <div className="rounded-xl border border-dashed bg-surface-muted/40 p-3 text-[12px] text-muted-foreground">
                Calling service is not configured.
                {permissions.canConfigureTelephony && (
                  <button
                    type="button"
                    onClick={() => setActiveRoute('settings')}
                    className="ml-1.5 font-medium text-primary hover:underline"
                  >
                    Configure telephony
                  </button>
                )}
              </div>
            ) : (
              telephony.virtualSlots.map((slot) => (
                <div
                  key={slot.slot}
                  className="flex items-center justify-between rounded-xl border bg-surface-muted/45 px-3 py-2 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{slot.label}</p>
                    <p className="truncate font-mono text-[12px] text-muted-foreground tabular-nums">
                      {slot.didNumber || 'Unassigned'}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize',
                      slot.status === 'active'
                        ? 'bg-success-surface text-success-foreground'
                        : 'bg-surface-muted text-muted-foreground',
                    )}
                  >
                    {slot.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </BentoCard>

        {/* 3. Real-Time KPI Cards (4 x 3 cols) */}
        <div className="md:col-span-3">
          <MetricCard
            label="Active pipeline value"
            value={metrics.pipelineValue}
            prefix={orgCurrency === 'INR' ? '₹' : '$'}
            subtitle={`${metrics.totalLeads} total leads`}
            icon={<TrendingUp className="h-4 w-4" />}
            tone="primary"
            onClick={() => setActiveRoute('crm')}
          />
        </div>
        <div className="md:col-span-3">
          <MetricCard
            label="Conversion rate"
            value={metrics.conversionRate}
            suffix="%"
            decimals={1}
            subtitle={`${metrics.convertedCount} converted out of ${metrics.totalLeads}`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
            onClick={() => setActiveRoute('analytics')}
          />
        </div>
        <div className="md:col-span-3">
          <MetricCard
            label="Connected calls"
            value={metrics.totalCalls}
            delta={
              metrics.callsDeltaPct !== null
                ? `${metrics.callsDeltaPct > 0 ? '+' : ''}${metrics.callsDeltaPct}%`
                : undefined
            }
            deltaDirection={
              metrics.callsDeltaPct === null
                ? 'neutral'
                : metrics.callsDeltaPct >= 0
                  ? 'up'
                  : 'down'
            }
            subtitle={`${metrics.avgDurationSec}s avg duration`}
            icon={<PhoneCall className="h-4 w-4" />}
            tone="primary"
            onClick={() => setActiveRoute('calls')}
          />
        </div>
        <div className="md:col-span-3">
          <MetricCard
            label="Available employees"
            value={metrics.activeAgents}
            suffix={`/${metrics.totalEmployees}`}
            subtitle="Active presence"
            icon={<Users className="h-4 w-4" />}
            tone="warning"
          />
        </div>

        {/* 4. Conversation Intelligence Chart + Connection Topology (Balanced Height Row) */}
        <div className="flex md:col-span-7">
          <ChartContainer
            title="Conversation intelligence"
            subtitle="Inbound and outbound call volume across the selected period"
            range={chartRange}
            onRangeChange={setChartRange}
            summaryText={`Calculated from ${metrics.totalCalls} recorded calls (${metrics.avgAnswerSec}s average answer time).`}
            className="flex-1"
          >
            <div className="h-[290px] w-full">
              {intelligenceSeries.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed text-[13px] text-muted-foreground">
                  No call activity recorded for this period.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={intelligenceSeries}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="auraGradOutbound" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="auraGradInbound" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<AuraChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="outbound"
                      name="Outbound calls"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      fill="url(#auraGradOutbound)"
                    />
                    <Area
                      type="monotone"
                      dataKey="inbound"
                      name="Inbound calls"
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      fill="url(#auraGradInbound)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </ChartContainer>
        </div>

        <div className="flex md:col-span-5">
          <ConnectionAura
            branches={visibleBranches}
            employees={visibleEmployees}
            telephony={telephony}
            selectedBranchId={selectedBranchId}
            onSelectBranch={(b) => setSelectedBranchId(b.id)}
            isDemoMode={isDemoMode}
            compact
            className="flex-1"
          />
        </div>

        {/* 6. Branch Performance (4 cols) */}
        <BentoCard span="md:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[16px] font-semibold text-foreground">Branch performance</h3>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {serverBranchPerf.length > 0 ? (
              serverBranchPerf.map((br) => (
                <div key={br.branch_id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="truncate font-medium text-foreground">
                      {br.name} ({br.code})
                    </span>
                    <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
                      {br.converted_count} converted out of {br.leads_count} leads &mdash;{' '}
                      {br.conversion_rate}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${Math.min(100, br.conversion_rate)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              visibleBranches.map((br) => {
                const pct = Math.min(
                  100,
                  Math.round((br.monthlyConverted / Math.max(1, br.monthlyTarget)) * 100),
                )
                return (
                  <div key={br.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-foreground">
                        {br.name} ({br.code})
                      </span>
                      <span className="text-[12px] text-muted-foreground tabular-nums">
                        {br.monthlyConverted} of {br.monthlyTarget} &mdash; {pct}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </BentoCard>

        {/* 7. Sales Pipeline (4 cols) */}
        <BentoCard span="md:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[16px] font-semibold text-foreground">Sales pipeline</h3>
            <span className="text-[12px] text-muted-foreground tabular-nums">
              {visibleLeads.length} total leads
            </span>
          </div>
          <div className="space-y-2.5">
            {funnelStats.map((stage) => (
              <div key={stage.id} className="space-y-1">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-foreground">{stage.label}</span>
                  <span className="text-[12px] text-muted-foreground tabular-nums">
                    {stage.count} &middot; {formatCurrency(stage.value, orgCurrency)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted/80">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${stage.widthPct}%`,
                      backgroundColor: stage.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* 8. Employee Availability (4 cols) */}
        <BentoCard span="md:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[16px] font-semibold text-foreground">Employee availability</h3>
            <span className="text-[12px] text-muted-foreground">Live presence</span>
          </div>
          <div className="space-y-2">
            {visibleEmployees.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted-foreground">
                No employees available in this scope.
              </p>
            ) : (
              visibleEmployees.slice(0, 5).map((emp) => (
                <div
                  key={emp.id}
                  className="flex items-center justify-between rounded-xl border bg-surface-muted/35 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-surface text-[11px] font-semibold text-accent-foreground">
                      {getInitials(emp.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{emp.name}</p>
                      <p className="truncate text-[12px] text-muted-foreground tabular-nums">
                        Extension {emp.extension}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',
                      emp.status === 'on_call' && 'bg-success-surface text-success-foreground',
                      emp.status === 'online' && 'bg-accent-surface text-accent-foreground',
                      emp.status === 'away' && 'bg-warning-surface text-warning-foreground',
                      emp.status === 'offline' && 'bg-surface-muted text-muted-foreground',
                    )}
                  >
                    {emp.status === 'online'
                      ? 'Available'
                      : emp.status === 'on_call'
                        ? 'In call'
                        : emp.status === 'away'
                          ? 'Away'
                          : 'Offline'}
                  </span>
                </div>
              ))
            )}
          </div>
        </BentoCard>

        {/* 9. Upcoming Follow-ups (6 cols) */}
        <BentoCard span="md:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <h3 className="text-[16px] font-semibold text-foreground">Upcoming follow-ups</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('followups')}
              className="text-[13px] font-medium text-primary hover:underline"
            >
              View schedule &rarr;
            </button>
          </div>
          <div className="space-y-2">
            {upcomingFollowUps.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted-foreground">
                No upcoming follow-ups. You are up to date.
              </p>
            ) : (
              upcomingFollowUps.map((fu) => (
                <div
                  key={fu.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-surface-muted/35 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-medium text-foreground">
                        {fu.customerName}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-medium',
                          fu.status === 'overdue'
                            ? 'bg-danger-surface text-danger-foreground'
                            : 'bg-warning-surface text-warning-foreground',
                        )}
                      >
                        {fu.status === 'overdue' ? 'Overdue' : formatDateTime(fu.scheduledFor)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{fu.note}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        startOutboundCall({
                          phone: fu.phone,
                          customerName: fu.customerName,
                          company: fu.company,
                          leadId: fu.leadId,
                        })
                      }
                      aria-label={`Call ${fu.customerName}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-success px-2.5 text-[12px] font-medium text-white hover:brightness-105"
                    >
                      <Phone className="h-3 w-3" /> Call
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFollowUpComplete(fu.id)}
                      aria-label={`Complete follow-up for ${fu.customerName}`}
                      className="inline-flex h-8 items-center rounded-lg border bg-surface px-2.5 text-[12px] font-medium text-foreground hover:bg-surface-muted"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </BentoCard>

        {/* 10. Recent Activity (6 cols) */}
        <BentoCard span="md:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[16px] font-semibold text-foreground">Recent activity</h3>
            <button
              type="button"
              onClick={() => {
                if (visibleLeads[0]) setSelectedLeadForDrawer(visibleLeads[0])
                setActiveRoute('crm')
              }}
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Manage leads &rarr;
            </button>
          </div>
          <ActivityTimeline items={visibleActivityLogs} maxItems={5} />
        </BentoCard>
      </BentoGrid>
    </AnimatedPage>
  )
}
