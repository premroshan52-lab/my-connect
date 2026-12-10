import { useMemo, useState } from 'react'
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
  { id: 'new', label: 'New Inbound', color: 'var(--chart-5)' },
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

  // Real calculated metrics from store data
  const metrics = useMemo(() => {
    const totalCalls = visibleCalls.length
    const convertedLeads = visibleLeads.filter((l) => l.stage === 'converted')
    const pipelineValue = visibleLeads
      .filter((l) => l.stage !== 'lost')
      .reduce((acc, l) => acc + l.value, 0)
    const conversionRate =
      visibleLeads.length > 0
        ? (convertedLeads.length / visibleLeads.length) * 100
        : 0
    const activeAgents = visibleEmployees.filter(
      (e) => e.status === 'online' || e.status === 'on_call',
    ).length
    const avgDurationSec =
      totalCalls > 0
        ? Math.round(visibleCalls.reduce((s, c) => s + c.durationSec, 0) / totalCalls)
        : 0

    return {
      totalCalls,
      convertedCount: convertedLeads.length,
      pipelineValue,
      conversionRate,
      activeAgents,
      avgDurationSec,
    }
  }, [visibleCalls, visibleLeads, visibleEmployees])

  const intelligenceSeries = useMemo(() => {
    const multiplier = chartRange === '7d' ? 0.45 : chartRange === '90d' ? 2.4 : 1
    const base = [
      { day: 'Mon', outbound: 64, inbound: 42, conversions: 11 },
      { day: 'Tue', outbound: 78, inbound: 51, conversions: 15 },
      { day: 'Wed', outbound: 72, inbound: 48, conversions: 14 },
      { day: 'Thu', outbound: 94, inbound: 63, conversions: 21 },
      { day: 'Fri', outbound: 88, inbound: 57, conversions: 19 },
      { day: 'Sat', outbound: 46, inbound: 31, conversions: 9 },
      { day: 'Sun', outbound: 38, inbound: 26, conversions: 7 },
    ]
    const scale = (visibleBranches.length / 5) * multiplier
    return base.map((pt) => ({
      day: pt.day,
      outbound: Math.max(4, Math.round(pt.outbound * scale) + visibleCalls.length),
      inbound: Math.max(3, Math.round(pt.inbound * scale)),
      conversions: Math.max(1, Math.round(pt.conversions * scale) + metrics.convertedCount),
    }))
  }, [chartRange, visibleBranches.length, visibleCalls.length, metrics.convertedCount])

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
        widthPct: Math.max(18, Math.round((count / maxCount) * 100)),
      }
    })
  }, [visibleLeads])

  const upcomingFollowUps = useMemo(
    () => visibleFollowUps.filter((f) => f.status !== 'completed').slice(0, 4),
    [visibleFollowUps],
  )

  if (!currentUser) return null

  return (
    <AnimatedPage className="space-y-4">
      <BentoGrid>
        {/* 1. Personalized Welcome Banner (8 cols) */}
        <BentoCard
          span="md:col-span-8"
          className="relative overflow-hidden bg-gradient-to-br from-surface via-surface to-accent-surface/40"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <LiveStatus label="Network Operational" tone="success" />
                <span className="font-mono text-[11px] text-muted-foreground">
                  Ext {currentUser.extension} &middot;{' '}
                  {permissions.canViewAllBranches ? 'Global Scope' : 'Branch Isolated'}
                </span>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">
                Good morning, {currentUser.name.split(' ')[0]}
              </h1>
              <p className="max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {visibleLeads.length} active pipeline leads worth{' '}
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCurrency(metrics.pipelineValue)}
                </span>{' '}
                across {visibleBranches.length} connected branch
                {visibleBranches.length > 1 ? 'es' : ''}. {upcomingFollowUps.length} pending
                follow-up{upcomingFollowUps.length === 1 ? '' : 's'} queued.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PremiumButton
                variant="primary"
                size="md"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => setActiveRoute('crm')}
              >
                Open CRM Queue
              </PremiumButton>
              {permissions.canViewLiveOperations && (
                <PremiumButton
                  variant="outline"
                  size="md"
                  leftIcon={<Radio className="h-4 w-4 text-primary" />}
                  onClick={() => setActiveRoute('operations')}
                >
                  Live Ops
                </PremiumButton>
              )}
            </div>
          </div>
        </BentoCard>

        {/* 5. Live Connection Hub Summary (4 cols) */}
        <BentoCard span="md:col-span-4" className="flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live Connection Hub
            </span>
            <span className="font-mono text-[11px] text-success">{telephony.latencyMs}ms RTT</span>
          </div>
          <div className="mt-3 space-y-2">
            {telephony.virtualSlots.map((slot) => (
              <div
                key={slot.slot}
                className="flex items-center justify-between rounded-xl border bg-surface-muted/45 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    Virtual Slot #{slot.slot}
                  </p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {slot.didNumber}
                  </p>
                </div>
                <span className="rounded-full bg-success-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-success-foreground tabular-nums">
                  {slot.concurrentChannels}/{slot.maxChannels} ch
                </span>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* 3. Real-Time KPI Cards (4 x 3 cols) */}
        <div className="md:col-span-3">
          <MetricCard
            label="Active Pipeline Value"
            value={metrics.pipelineValue}
            prefix="$"
            delta="+14.2%"
            deltaDirection="up"
            subtitle="qualified leads"
            icon={<TrendingUp className="h-4 w-4" />}
            sparkline={[32, 38, 35, 44, 49, 54, 62]}
            tone="primary"
            onClick={() => setActiveRoute('crm')}
          />
        </div>
        <div className="md:col-span-3">
          <MetricCard
            label="Conversion Rate"
            value={metrics.conversionRate}
            suffix="%"
            decimals={1}
            delta="+2.4%"
            deltaDirection="up"
            subtitle={`${metrics.convertedCount} won`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            sparkline={[12, 14, 13, 16, 18, 19, 21]}
            tone="success"
            onClick={() => setActiveRoute('analytics')}
          />
        </div>
        <div className="md:col-span-3">
          <MetricCard
            label="Connected Call Logs"
            value={metrics.totalCalls}
            delta={`${metrics.avgDurationSec}s avg`}
            deltaDirection="neutral"
            subtitle="handle time"
            icon={<PhoneCall className="h-4 w-4" />}
            sparkline={[18, 22, 19, 25, 29, 27, 34]}
            tone="primary"
            onClick={() => setActiveRoute('calls')}
          />
        </div>
        <div className="md:col-span-3">
          <MetricCard
            label="Agents Available"
            value={metrics.activeAgents}
            suffix={`/${visibleEmployees.length}`}
            delta="Live presence"
            deltaDirection="up"
            subtitle="SIP registered"
            icon={<Users className="h-4 w-4" />}
            sparkline={[8, 9, 10, 9, 11, 10, 12]}
            tone="warning"
          />
        </div>

        {/* 4. Conversation Intelligence Chart (7 cols) */}
        <div className="md:col-span-7">
          <ChartContainer
            title="Conversation Intelligence"
            subtitle="Inbound vs. outbound call velocity and closed conversions"
            range={chartRange}
            onRangeChange={setChartRange}
            summaryText="Peak conversion velocity occurs mid-week when outbound follow-up SLAs stay under 3 hours."
          >
            <div className="h-[245px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={intelligenceSeries}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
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
                    name="Outbound Calls"
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    fill="url(#auraGradOutbound)"
                  />
                  <Area
                    type="monotone"
                    dataKey="inbound"
                    name="Inbound Calls"
                    stroke="var(--chart-2)"
                    strokeWidth={2}
                    fill="url(#auraGradInbound)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartContainer>
        </div>

        {/* 2. Signature Connectivity Illustration (5 cols) */}
        <div className="md:col-span-5">
          <ConnectionAura
            branches={visibleBranches}
            employees={visibleEmployees}
            telephony={telephony}
            selectedBranchId={selectedBranchId}
            onSelectBranch={(b) => setSelectedBranchId(b.id)}
            isDemoMode={isDemoMode}
            compact
            className="h-full"
          />
        </div>

        {/* 6. Branch Performance (4 cols) */}
        <BentoCard span="md:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-foreground">
              Branch Performance
            </h3>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="space-y-3">
            {visibleBranches.map((br) => {
              const pct = Math.min(
                100,
                Math.round((br.monthlyConverted / Math.max(1, br.monthlyTarget)) * 100),
              )
              return (
                <div key={br.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {br.name}{' '}
                      <span className="font-mono text-[10px] text-muted-foreground">
                        ({br.code})
                      </span>
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-foreground tabular-nums">
                      {br.monthlyConverted}/{br.monthlyTarget} ({pct}%)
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
            })}
          </div>
        </BentoCard>

        {/* 8. Lead Conversion Funnel (4 cols) */}
        <BentoCard span="md:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-foreground">
              Lead Conversion Funnel
            </h3>
            <span className="font-mono text-[11px] text-muted-foreground">
              {visibleLeads.length} total
            </span>
          </div>
          <div className="space-y-2.5">
            {funnelStats.map((stage) => (
              <div key={stage.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{stage.label}</span>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {stage.count} &middot; {formatCurrency(stage.value)}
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

        {/* 7. Employee Availability (4 cols) */}
        <BentoCard span="md:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-foreground">
              Agent Availability
            </h3>
            <span className="text-[11px] text-muted-foreground">Live extension desk</span>
          </div>
          <div className="space-y-2">
            {visibleEmployees.slice(0, 5).map((emp) => (
              <div
                key={emp.id}
                className="flex items-center justify-between rounded-xl border bg-surface-muted/35 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-surface text-[10px] font-bold text-accent-foreground">
                    {getInitials(emp.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{emp.name}</p>
                    <p className="truncate font-mono text-[10px] text-muted-foreground">
                      Ext {emp.extension}
                      {emp.currentCallCustomer ? ` · ${emp.currentCallCustomer}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                    emp.status === 'on_call' && 'bg-success-surface text-success-foreground',
                    emp.status === 'online' && 'bg-accent-surface text-accent-foreground',
                    emp.status === 'away' && 'bg-warning-surface text-warning-foreground',
                    emp.status === 'offline' && 'bg-surface-muted text-muted-foreground',
                  )}
                >
                  {emp.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* 10. Upcoming Follow-ups (6 cols) */}
        <BentoCard span="md:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <h3 className="font-display text-base font-semibold text-foreground">
                Upcoming Follow-ups
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('followups')}
              className="text-xs font-medium text-primary hover:underline"
            >
              View schedule &rarr;
            </button>
          </div>
          <div className="space-y-2">
            {upcomingFollowUps.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                All scheduled follow-ups are completed.
              </p>
            ) : (
              upcomingFollowUps.map((fu) => (
                <div
                  key={fu.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-surface-muted/35 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {fu.customerName}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                          fu.status === 'overdue'
                            ? 'bg-danger-surface text-danger-foreground'
                            : 'bg-warning-surface text-warning-foreground',
                        )}
                      >
                        {fu.status === 'overdue' ? 'Overdue' : formatDateTime(fu.scheduledFor)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{fu.note}</p>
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
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-success px-2.5 text-[11px] font-semibold text-white hover:brightness-105"
                    >
                      <Phone className="h-3 w-3" /> Call
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFollowUpComplete(fu.id)}
                      aria-label={`Complete follow-up for ${fu.customerName}`}
                      className="inline-flex h-8 items-center rounded-lg border bg-surface px-2.5 text-[11px] font-medium text-foreground hover:bg-surface-muted"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </BentoCard>

        {/* 9. Recent Activity (6 cols) */}
        <BentoCard span="md:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-foreground">
              Recent Network Activity
            </h3>
            <button
              type="button"
              onClick={() => {
                if (visibleLeads[0]) setSelectedLeadForDrawer(visibleLeads[0])
                setActiveRoute('crm')
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              Inspect CRM &rarr;
            </button>
          </div>
          <ActivityTimeline items={visibleActivityLogs} maxItems={5} />
        </BentoCard>
      </BentoGrid>
    </AnimatedPage>
  )
}
