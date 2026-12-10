import { useState } from 'react'
import { Building2, PhoneCall, Plus, Users, UsersRound } from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { AnimatedTabs } from '@/components/ui/AnimatedTabs'
import { AnimatedDialog } from '@/components/ui/AnimatedDialog'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { cn, getInitials } from '@/lib/utils'
import type { UserRole } from '@/types/erp'

export function OrganizationPage() {
  const {
    currentUser,
    permissions,
    visibleBranches,
    visibleTeams,
    visibleEmployees,
    addBranch,
    addTeam,
    addEmployee,
    startOutboundCall,
  } = useAppStore()

  const [tab, setTab] = useState<'branches' | 'teams' | 'employees'>('employees')
  const [branchDialog, setBranchDialog] = useState(false)
  const [teamDialog, setTeamDialog] = useState(false)
  const [empDialog, setEmpDialog] = useState(false)

  // Branch form
  const [brName, setBrName] = useState('')
  const [brCode, setBrCode] = useState('')
  const [brCity, setBrCity] = useState('')
  const [brRegion, setBrRegion] = useState('US East')
  const [brSlot, setBrSlot] = useState<1 | 2>(1)

  // Team form
  const [tmName, setTmName] = useState('')
  const [tmFocus, setTmFocus] = useState('')
  const [tmBranchId, setTmBranchId] = useState(visibleBranches[0]?.id ?? 'br-nyc')

  // Employee form
  const [empName, setEmpName] = useState('')
  const [empEmail, setEmpEmail] = useState('')
  const [empExt, setEmpExt] = useState('125')
  const [empRole, setEmpRole] = useState<UserRole>('employee')
  const [empBranchId, setEmpBranchId] = useState(visibleBranches[0]?.id ?? 'br-nyc')

  return (
    <AnimatedPage className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Organization &amp; Directory
          </h1>
          <p className="text-xs text-muted-foreground">
            {permissions.canViewAllBranches
              ? 'Global branch network, squads, and SIP extensions'
              : 'Branch-isolated teams and extension directory'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AnimatedTabs
            layoutId="org-tabs"
            value={tab}
            onChange={setTab}
            items={[
              {
                id: 'employees',
                label: 'Employees',
                icon: <Users className="h-3.5 w-3.5" />,
                badge: visibleEmployees.length,
              },
              {
                id: 'teams',
                label: 'Teams',
                icon: <UsersRound className="h-3.5 w-3.5" />,
                badge: visibleTeams.length,
              },
              {
                id: 'branches',
                label: 'Branches',
                icon: <Building2 className="h-3.5 w-3.5" />,
                badge: visibleBranches.length,
              },
            ]}
          />

          {tab === 'branches' && permissions.canManageBranches && (
            <PremiumButton
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setBranchDialog(true)}
            >
              Add Branch
            </PremiumButton>
          )}
          {tab === 'teams' && permissions.canManageTeams && (
            <PremiumButton
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setTeamDialog(true)}
            >
              Add Team
            </PremiumButton>
          )}
          {tab === 'employees' && permissions.canManageEmployees && (
            <PremiumButton
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setEmpDialog(true)}
            >
              Add Employee
            </PremiumButton>
          )}
        </div>
      </div>

      {tab === 'branches' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {visibleBranches.map((br) => {
            const pct = Math.round((br.monthlyConverted / Math.max(1, br.monthlyTarget)) * 100)
            return (
              <div
                key={br.id}
                className="rounded-2xl border bg-surface p-4 shadow-[var(--shadow-subtle)]"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-accent-surface px-2 py-0.5 font-mono text-[11px] font-bold text-accent-foreground">
                        {br.code}
                      </span>
                      <h3 className="font-display text-sm font-bold text-foreground">{br.name}</h3>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {br.city} &middot; {br.region}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-primary">
                    Slot #{br.virtualNumberSlot}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-surface-muted/45 p-3 text-xs">
                  <div>
                    <p className="text-[10px] text-muted-foreground">Active Agents</p>
                    <p className="font-mono font-semibold text-foreground">
                      {br.activeAgents}/{br.totalAgents}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground">Monthly Target</p>
                    <p className="font-mono font-semibold text-foreground">
                      {br.monthlyConverted}/{br.monthlyTarget} ({pct}%)
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground">
                  Lead: <span className="font-medium text-foreground">{br.managerName}</span>
                </p>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'teams' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleTeams.map((tm) => {
            const branch = visibleBranches.find((b) => b.id === tm.branchId)
            return (
              <div
                key={tm.id}
                className="rounded-2xl border bg-surface p-4 shadow-[var(--shadow-subtle)]"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold text-foreground">{tm.name}</h3>
                    <p className="text-xs text-muted-foreground">{tm.focusArea}</p>
                  </div>
                  <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-mono text-[11px] text-foreground">
                    {branch?.code ?? 'CORE'}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{tm.memberCount} team members</span>
                  <span className="font-mono font-semibold text-success">
                    {tm.currentConversions}/{tm.targetConversions} conversions
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'employees' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEmployees.map((emp) => {
            const branch = visibleBranches.find((b) => b.id === emp.branchId)
            return (
              <div
                key={emp.id}
                className="flex flex-col justify-between rounded-2xl border bg-surface p-4 shadow-[var(--shadow-subtle)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-surface text-xs font-bold text-accent-foreground">
                      {getInitials(emp.name)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{emp.name}</p>
                      <p className="text-[11px] capitalize text-muted-foreground">
                        {emp.role.replace('_', ' ')} &middot; {branch?.code ?? 'CORE'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                      emp.status === 'on_call' && 'bg-success-surface text-success-foreground',
                      emp.status === 'online' && 'bg-accent-surface text-accent-foreground',
                      emp.status === 'away' && 'bg-warning-surface text-warning-foreground',
                      emp.status === 'offline' && 'bg-surface-muted text-muted-foreground',
                    )}
                  >
                    {emp.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-surface-muted/45 p-2.5 text-center text-xs">
                  <div>
                    <p className="text-[10px] text-muted-foreground">Extension</p>
                    <p className="font-mono font-semibold">#{emp.extension}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground">Calls Today</p>
                    <p className="font-mono font-semibold">{emp.callsToday}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground">Won</p>
                    <p className="font-mono font-semibold text-success">{emp.conversionsMonth}</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="truncate text-[11px] text-muted-foreground">{emp.email}</span>
                  <button
                    type="button"
                    onClick={() =>
                      startOutboundCall({ phone: emp.extension, customerName: emp.name })
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-lg border bg-surface px-2 text-[11px] font-medium text-foreground hover:border-primary"
                  >
                    <PhoneCall className="h-3 w-3 text-success" /> Intercom
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add Branch Dialog */}
      <AnimatedDialog open={branchDialog} onOpenChange={setBranchDialog} title="Provision Branch">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!brName.trim() || !brCode.trim()) return
            addBranch({
              name: brName.trim(),
              code: brCode.trim().toUpperCase(),
              city: brCity.trim() || 'Chicago',
              region: brRegion,
              managerName: currentUser?.name ?? 'Branch Director',
              totalAgents: 10,
              connectionState: 'connected',
              virtualNumberSlot: brSlot,
              monthlyTarget: 80,
              avgResponseSec: 15,
            })
            setBrName('')
            setBrCode('')
            setBranchDialog(false)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Branch Name</label>
              <input
                required
                value={brName}
                onChange={(e) => setBrName(e.target.value)}
                placeholder="Chicago Central"
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Code</label>
              <input
                required
                maxLength={4}
                value={brCode}
                onChange={(e) => setBrCode(e.target.value)}
                placeholder="ORD"
                className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">City</label>
              <input
                value={brCity}
                onChange={(e) => setBrCity(e.target.value)}
                placeholder="Chicago"
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Region</label>
              <input
                value={brRegion}
                onChange={(e) => setBrRegion(e.target.value)}
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Assigned Central Virtual Slot</label>
            <select
              value={brSlot}
              onChange={(e) => setBrSlot(Number(e.target.value) as 1 | 2)}
              className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
            >
              <option value={1}>Central Virtual Slot #1</option>
              <option value={2}>Central Virtual Slot #2</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <PremiumButton variant="outline" onClick={() => setBranchDialog(false)}>
              Cancel
            </PremiumButton>
            <PremiumButton type="submit" variant="primary">
              Create Branch
            </PremiumButton>
          </div>
        </form>
      </AnimatedDialog>

      {/* Add Team Dialog */}
      <AnimatedDialog open={teamDialog} onOpenChange={setTeamDialog} title="Create Squad / Team">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!tmName.trim()) return
            addTeam({
              name: tmName.trim(),
              branchId: tmBranchId,
              leaderId: visibleEmployees[0]?.id ?? 'usr-tl-1',
              focusArea: tmFocus.trim() || 'Inbound & Outbound Conversions',
              memberCount: 5,
              targetConversions: 45,
            })
            setTmName('')
            setTeamDialog(false)
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Team Name</label>
            <input
              required
              value={tmName}
              onChange={(e) => setTmName(e.target.value)}
              placeholder="Strategic Accounts Pod"
              className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Branch</label>
            <select
              value={tmBranchId}
              onChange={(e) => setTmBranchId(e.target.value)}
              className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
            >
              {visibleBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Focus Area</label>
            <input
              value={tmFocus}
              onChange={(e) => setTmFocus(e.target.value)}
              placeholder="Enterprise Inbound"
              className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <PremiumButton variant="outline" onClick={() => setTeamDialog(false)}>
              Cancel
            </PremiumButton>
            <PremiumButton type="submit" variant="primary">
              Create Team
            </PremiumButton>
          </div>
        </form>
      </AnimatedDialog>

      {/* Add Employee Dialog */}
      <AnimatedDialog open={empDialog} onOpenChange={setEmpDialog} title="Add Employee & Extension">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!empName.trim() || !empEmail.trim()) return
            addEmployee({
              name: empName.trim(),
              email: empEmail.trim(),
              role: empRole,
              branchId: empBranchId,
              teamId: visibleTeams[0]?.id ?? 'tm-nyc-ent',
              extension: empExt.trim() || '125',
              status: 'online',
            })
            setEmpName('')
            setEmpEmail('')
            setEmpDialog(false)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name</label>
              <input
                required
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="Taylor Quinn"
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">SIP Extension</label>
              <input
                required
                value={empExt}
                onChange={(e) => setEmpExt(e.target.value)}
                className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Corporate Email</label>
            <input
              required
              type="email"
              value={empEmail}
              onChange={(e) => setEmpEmail(e.target.value)}
              placeholder="taylor.q@myconnect.io"
              className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Role</label>
              <select
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value as UserRole)}
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
              >
                <option value="employee">Employee</option>
                <option value="team_leader">Team Leader</option>
                {permissions.canManageBranches && (
                  <option value="branch_admin">Branch Admin</option>
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Branch</label>
              <select
                value={empBranchId}
                onChange={(e) => setEmpBranchId(e.target.value)}
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs"
              >
                {visibleBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <PremiumButton variant="outline" onClick={() => setEmpDialog(false)}>
              Cancel
            </PremiumButton>
            <PremiumButton type="submit" variant="primary">
              Add Agent
            </PremiumButton>
          </div>
        </form>
      </AnimatedDialog>
    </AnimatedPage>
  )
}
