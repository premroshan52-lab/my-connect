import React from 'react'
import {
  Activity,
  Building2,
  CalendarClock,
  CheckCircle2,
  Phone,
  PhoneCall,
  TrendingUp,
  Users,
  ArrowRight,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { formatCurrency, formatDateTime, getInitials } from '@/lib/utils'

function StatCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string
  value: string | number
  subtitle: string
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-2xl border bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{title}</p>
        <span className="rounded-xl bg-accent-surface p-2 text-primary">
          {icon}
        </span>
      </div>
      <p className="mt-3 text-3xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
    </div>
  )
}

function SectionCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border bg-surface p-5 shadow-sm">
      <h2 className="mb-4 font-display text-base font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

export function DashboardPage() {
  const {
    currentUser,
    visibleBranches,
    visibleEmployees,
    visibleLeads,
    visibleCalls,
    visibleFollowUps,
    setActiveRoute,
    startOutboundCall,
    toggleFollowUpComplete,
    setSelectedLeadForDrawer,
  } = useAppStore()

  if (!currentUser) return null

  const role = currentUser.role

  const matchedEmployee = visibleEmployees.find(
    (employee) =>
      employee.email.toLowerCase() === currentUser.email.toLowerCase(),
  )

  const currentTeamId = currentUser.teamId || matchedEmployee?.teamId

  const teamMembers = visibleEmployees.filter(
    (employee) => currentTeamId && employee.teamId === currentTeamId,
  )

  const teamMemberIds = new Set([
    currentUser.id,
    ...teamMembers.map((employee) => employee.id),
  ])

  const isEmployee = role === 'employee'
  const isTeamLeader = role === 'team_leader'

  const personalLeads = visibleLeads.filter(
    (lead) =>
      lead.assignedToId === currentUser.id ||
      lead.assignedToId === matchedEmployee?.id,
  )

  const personalCalls = visibleCalls.filter(
    (call) =>
      call.agentId === currentUser.id ||
      call.agentId === matchedEmployee?.id,
  )

  const personalFollowUps = visibleFollowUps.filter(
    (followUp) =>
      followUp.assignedToId === currentUser.id ||
      followUp.assignedToId === matchedEmployee?.id,
  )

  const teamLeads = visibleLeads.filter(
    (lead) => teamMemberIds.has(lead.assignedToId),
  )

  const teamCalls = visibleCalls.filter(
    (call) => teamMemberIds.has(call.agentId),
  )

  const teamFollowUps = visibleFollowUps.filter(
    (followUp) => teamMemberIds.has(followUp.assignedToId),
  )

  const dashboardLeads = isEmployee
    ? personalLeads
    : isTeamLeader
      ? teamLeads
      : visibleLeads

    const dashboardFollowUps = isEmployee
    ? personalFollowUps
    : isTeamLeader
      ? teamFollowUps
      : visibleFollowUps

  const convertedCount = dashboardLeads.filter(
    (lead) => lead.stage === 'converted',
  ).length

  const pipelineValue = dashboardLeads
    .filter((lead) => lead.stage !== 'lost')
    .reduce((total, lead) => total + lead.value, 0)

  const pendingFollowUps = dashboardFollowUps.filter(
    (followUp) => followUp.status !== 'completed',
  )

  const activeEmployees = visibleEmployees.filter(
    (employee) =>
      employee.status === 'online' || employee.status === 'on_call',
  ).length

  const roleTitle: Record<string, string> = {
    super_admin: 'Super Admin Dashboard',
    branch_admin: 'Branch Admin Dashboard',
    team_leader: 'Team Leader Dashboard',
    employee: 'Employee Dashboard',
  }

  const roleDescription: Record<string, string> = {
    super_admin: 'Monitor your entire organization and its performance.',
    branch_admin: 'Monitor your branch, employees, and business performance.',
    team_leader: 'Manage your team and monitor its daily performance.',
    employee: 'Track your personal work and assigned customer activities.',
  }

  const dashboardTitle = roleTitle[role] || 'Dashboard'
  const dashboardDescription = roleDescription[role] || 'Welcome to your dashboard.'

  const upcomingFollowUps = pendingFollowUps.slice(0, 5)

  return (
    <AnimatedPage className="space-y-6">
      <div className="rounded-2xl border bg-gradient-to-br from-surface to-accent-surface/40 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {dashboardTitle}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-foreground">
              Welcome, {currentUser.name}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {dashboardDescription}
            </p>
          </div>
          <button
            onClick={() => setActiveRoute('crm')}
            className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white"
          >
            Open CRM <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {role === 'super_admin' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Branches"
              value={visibleBranches.length}
              subtitle="Connected branches"
              icon={<Building2 className="h-5 w-5" />}
            />
            <StatCard
              title="Total Employees"
              value={visibleEmployees.length}
              subtitle="Across the organization"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              title="Total Calls"
              value={visibleCalls.length}
              subtitle="Organization call records"
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              title="Converted Leads"
              value={convertedCount}
              subtitle="Successful conversions"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Organization Branches">
              <div className="space-y-3">
                {visibleBranches.map((branch) => (
                  <div
                    key={branch.id}
                    className="flex items-center justify-between rounded-xl border p-3"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{branch.name}</p>
                      <p className="text-xs text-muted-foreground">{branch.code}</p>
                    </div>
                    <span className="text-sm font-medium">
                      {branch.monthlyConverted}/{branch.monthlyTarget}
                    </span>
                  </div>
                ))}
                {visibleBranches.length === 0 && (
                  <p className="text-sm text-muted-foreground">No branches available.</p>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Organization Overview">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Pipeline Value</p>
                  <p className="text-2xl font-bold">{formatCurrency(pipelineValue)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Active Employees</p>
                  <p className="text-2xl font-bold">{activeEmployees}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pending Follow-ups</p>
                  <p className="text-2xl font-bold">{pendingFollowUps.length}</p>
                </div>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {role === 'branch_admin' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Branch Employees"
              value={visibleEmployees.length}
              subtitle="Employees in your branch"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              title="Active Employees"
              value={activeEmployees}
              subtitle="Currently online or on call"
              icon={<Activity className="h-5 w-5" />}
            />
            <StatCard
              title="Branch Calls"
              value={visibleCalls.length}
              subtitle="Recorded calls"
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              title="Converted Leads"
              value={convertedCount}
              subtitle="Branch conversions"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Branch Performance">
              {visibleBranches.map((branch) => (
                <div key={branch.id} className="mb-4 rounded-xl border p-4">
                  <p className="font-semibold">{branch.name}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Monthly target: {branch.monthlyTarget}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Converted: {branch.monthlyConverted}
                  </p>
                </div>
              ))}
            </SectionCard>

            <SectionCard title="Employee Availability">
              <div className="space-y-3">
                {visibleEmployees.slice(0, 8).map((employee) => (
                  <div key={employee.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-surface text-xs font-bold">
                        {getInitials(employee.name)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{employee.name}</p>
                        <p className="text-xs text-muted-foreground">{employee.email}</p>
                      </div>
                    </div>
                    <span className="text-xs capitalize text-muted-foreground">
                      {employee.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {role === 'team_leader' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Team Members"
              value={teamMembers.length}
              subtitle="Members in your team"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              title="Team Calls"
              value={teamCalls.length}
              subtitle="Calls handled by your team"
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              title="Team Leads"
              value={teamLeads.length}
              subtitle="Assigned team leads"
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              title="Conversions"
              value={convertedCount}
              subtitle="Team converted leads"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
          </div>

          {!currentTeamId && (
            <div className="rounded-xl border border-warning p-4 text-sm text-muted-foreground">
              Your account does not have a team assigned yet. Ask your administrator to assign your team.
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="My Team Members">
              <div className="space-y-3">
                {teamMembers.map((employee) => (
                  <div key={employee.id} className="flex items-center justify-between rounded-xl border p-3">
                    <div>
                      <p className="text-sm font-semibold">{employee.name}</p>
                      <p className="text-xs text-muted-foreground">{employee.email}</p>
                    </div>
                    <span className="text-xs capitalize text-muted-foreground">
                      {employee.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
                {teamMembers.length === 0 && (
                  <p className="text-sm text-muted-foreground">No team members found.</p>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Team Work Summary">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Pipeline Value</p>
                  <p className="text-2xl font-bold">{formatCurrency(teamLeads.filter((lead) => lead.stage !== 'lost').reduce((sum, lead) => sum + lead.value, 0))}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pending Follow-ups</p>
                  <p className="text-2xl font-bold">{teamFollowUps.filter((item) => item.status !== 'completed').length}</p>
                </div>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {role === 'employee' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="My Calls"
              value={personalCalls.length}
              subtitle="Your call records"
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              title="My Leads"
              value={personalLeads.length}
              subtitle="Leads assigned to you"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              title="My Conversions"
              value={convertedCount}
              subtitle="Your successful conversions"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <StatCard
              title="Pending Follow-ups"
              value={personalFollowUps.filter((item) => item.status !== 'completed').length}
              subtitle="Your remaining tasks"
              icon={<CalendarClock className="h-5 w-5" />}
            />
          </div>

          <SectionCard title="My Performance">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">Pipeline Value</p>
                <p className="text-2xl font-bold">{formatCurrency(personalLeads.filter((lead) => lead.stage !== 'lost').reduce((sum, lead) => sum + lead.value, 0))}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Completed Follow-ups</p>
                <p className="text-2xl font-bold">
                  {personalFollowUps.filter((item) => item.status === 'completed').length}
                </p>
              </div>
            </div>
          </SectionCard>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Upcoming Follow-ups">
          <div className="space-y-3">
            {upcomingFollowUps.length === 0 ? (
              <p className="text-sm text-muted-foreground">No pending follow-ups.</p>
            ) : (
              upcomingFollowUps.map((followUp) => (
                <div key={followUp.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                  <div>
                    <p className="text-sm font-semibold">{followUp.customerName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(followUp.scheduledFor)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{followUp.note}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        startOutboundCall({
                          phone: followUp.phone,
                          customerName: followUp.customerName,
                          company: followUp.company,
                          leadId: followUp.leadId,
                        })
                      }
                      className="rounded-lg bg-success px-3 py-2 text-xs font-semibold text-white"
                    >
                      <Phone className="inline h-3 w-3" /> Call
                    </button>
                    <button
                      onClick={() => toggleFollowUpComplete(followUp.id)}
                      className="rounded-lg border px-3 py-2 text-xs font-semibold"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <button
            onClick={() => setActiveRoute('followups')}
            className="mt-4 text-sm font-semibold text-primary"
          >
            View all follow-ups â†’
          </button>
        </SectionCard>

        <SectionCard title="Assigned Leads">
          <div className="space-y-3">
            {dashboardLeads.slice(0, 6).map((lead) => (
              <button
                key={lead.id}
                onClick={() => {
                  setSelectedLeadForDrawer(lead)
                  setActiveRoute('crm')
                }}
                className="flex w-full items-center justify-between rounded-xl border p-3 text-left hover:bg-surface-muted"
              >
                <div>
                  <p className="text-sm font-semibold">{lead.name}</p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {lead.stage.replace('_', ' ')}
                  </p>
                </div>
                <span className="text-sm font-semibold">
                  {formatCurrency(lead.value)}
                </span>
              </button>
            ))}
            {dashboardLeads.length === 0 && (
              <p className="text-sm text-muted-foreground">No assigned leads found.</p>
            )}
          </div>
          <button
            onClick={() => setActiveRoute('crm')}
            className="mt-4 text-sm font-semibold text-primary"
          >
            Open CRM â†’
          </button>
        </SectionCard>
      </div>
    </AnimatedPage>
  )
}

