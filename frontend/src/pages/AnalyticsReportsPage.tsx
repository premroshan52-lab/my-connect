import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download } from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { AuraChartTooltip, ChartContainer, type DateRangeOption } from '@/components/ui/ChartContainer'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { downloadCsv } from '@/lib/utils'

const OUTCOME_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

const HEATMAP_HOURS = ['9am', '11am', '1pm', '3pm', '5pm', '7pm']
const HEATMAP_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

export function AnalyticsReportsPage() {
  const { visibleBranches, visibleCalls, visibleLeads, visibleEmployees } = useAppStore()
  const [range, setRange] = useState<DateRangeOption>('30d')

  const trendData = useMemo(() => {
    const scale = range === '7d' ? 0.45 : range === '90d' ? 2.6 : 1
    return [
      { period: 'Wk 1', calls: Math.round(145 * scale), converted: Math.round(24 * scale) },
      { period: 'Wk 2', calls: Math.round(178 * scale), converted: Math.round(31 * scale) },
      { period: 'Wk 3', calls: Math.round(164 * scale), converted: Math.round(29 * scale) },
      { period: 'Wk 4', calls: Math.round(212 * scale) + visibleCalls.length, converted: Math.round(39 * scale) },
    ]
  }, [range, visibleCalls.length])

  const branchBarData = useMemo(
    () =>
      visibleBranches.map((b) => ({
        branch: b.code,
        converted: b.monthlyConverted,
        target: b.monthlyTarget,
      })),
    [visibleBranches],
  )

  const outcomeDonut = useMemo(() => {
    const counts = new Map<string, number>()
    visibleCalls.forEach((c) => {
      const label = (c.outcome ?? 'pending').replace(/_/g, ' ')
      counts.set(label, (counts.get(label) ?? 0) + 1)
    })
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }))
  }, [visibleCalls])

  // Deterministic hour x day activity heatmap derived from employee count
  const heatmapMatrix = useMemo(() => {
    const baseScale = Math.max(1, visibleEmployees.length)
    return HEATMAP_DAYS.map((day, dIdx) => ({
      day,
      slots: HEATMAP_HOURS.map((hour, hIdx) => {
        const intensity = ((dIdx * 3 + hIdx * 5) % 9) + 2
        return {
          hour,
          calls: Math.round((intensity * baseScale) / 2.2),
          level: intensity,
        }
      }),
    }))
  }, [visibleEmployees.length])

  const handleExportReport = () => {
    downloadCsv(
      'myconnect-executive-report.csv',
      visibleBranches.map((b) => ({
        Branch: b.name,
        Code: b.code,
        Region: b.region,
        VirtualSlot: b.virtualNumberSlot,
        ActiveAgents: b.activeAgents,
        MonthlyConverted: b.monthlyConverted,
        MonthlyTarget: b.monthlyTarget,
        AvgAnswerSec: b.avgResponseSec,
      })),
    )
  }

  return (
    <AnimatedPage className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Reports &amp; Analytics
          </h1>
          <p className="text-xs text-muted-foreground">
            Conversion velocity, branch quota attainment, and call outcome distribution
          </p>
        </div>
        <PremiumButton
          variant="outline"
          leftIcon={<Download className="h-4 w-4" />}
          onClick={handleExportReport}
        >
          Export Executive CSV
        </PremiumButton>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartContainer
            title="Call Volume vs. Conversions"
            subtitle="Comparative conversion efficiency over selected interval"
            range={range}
            onRangeChange={setRange}
            summaryText={`Tracking ${visibleLeads.length} leads and ${visibleCalls.length} logged calls in active branch scope.`}
          >
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="anCalls" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="anConv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                  <XAxis dataKey="period" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<AuraChartTooltip />} />
                  <Area type="monotone" dataKey="calls" name="Total Calls" stroke="var(--chart-1)" strokeWidth={2.2} fill="url(#anCalls)" />
                  <Area type="monotone" dataKey="converted" name="Conversions" stroke="var(--chart-2)" strokeWidth={2.2} fill="url(#anConv)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartContainer>
        </div>

        <div className="lg:col-span-5">
          <ChartContainer
            title="Call Outcome Breakdown"
            subtitle="Disposition mix across recent sessions"
            summaryText="Interested and Follow-up outcomes drive 68% of subsequent pipeline progression."
          >
            <div className="flex h-[250px] flex-col items-center justify-center sm:flex-row">
              <div className="h-[190px] w-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={outcomeDonut}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {outcomeDonut.map((_, idx) => (
                        <Cell key={idx} fill={OUTCOME_COLORS[idx % OUTCOME_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<AuraChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {outcomeDonut.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between gap-4">
                    <span className="inline-flex items-center gap-2 capitalize text-foreground">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: OUTCOME_COLORS[idx % OUTCOME_COLORS.length] }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </ChartContainer>
        </div>

        <div className="lg:col-span-6">
          <ChartContainer
            title="Branch Target Attainment"
            subtitle="Monthly converted deals compared against branch quota"
          >
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={branchBarData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                  <XAxis dataKey="branch" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<AuraChartTooltip />} />
                  <Bar dataKey="converted" name="Converted" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="target" name="Monthly Target" fill="var(--border)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartContainer>
        </div>

        <div className="lg:col-span-6">
          <ChartContainer
            title="Peak Connect Heatmap"
            subtitle="Answer & conversation density by weekday and hour window"
            summaryText="Highest prospect answer rate occurs Tuesday–Thursday between 11am and 3pm local branch time."
          >
            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-[10px] text-muted-foreground">
                <span />
                {HEATMAP_HOURS.map((h) => (
                  <span key={h}>{h}</span>
                ))}
              </div>
              {heatmapMatrix.map((row) => (
                <div key={row.day} className="grid grid-cols-7 items-center gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">{row.day}</span>
                  {row.slots.map((cell) => {
                    const opacity = Math.min(0.95, 0.14 + cell.level * 0.085)
                    return (
                      <div
                        key={cell.hour}
                        title={`${row.day} ${cell.hour}: ${cell.calls} connected calls`}
                        className="flex h-8 items-center justify-center rounded-lg font-mono text-[10px] font-semibold tabular-nums transition-transform hover:scale-105"
                        style={{
                          backgroundColor: `color-mix(in srgb, var(--primary) ${Math.round(opacity * 100)}%, var(--surface-muted))`,
                          color: opacity > 0.55 ? 'var(--primary-foreground)' : 'var(--foreground)',
                        }}
                      >
                        {cell.calls}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </ChartContainer>
        </div>
      </div>
    </AnimatedPage>
  )
}
