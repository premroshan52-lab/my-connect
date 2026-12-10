import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Building2,
  ChevronRight,
  Lock,
  LogOut,
  Moon,
  Palette,
  PhoneIncoming,
  Search,
  Sun,
  Trees,
  UserCheck,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { useAuraTheme } from '@/components/aura/ThemeProvider'
import { AuraLogo } from '@/components/aura/AuraLogo'
import { LiveStatus } from '@/components/ui/LiveStatus'
import { NotificationCenter } from './NotificationCenter'
import { DEMO_ACCOUNTS, ROLE_PERMISSIONS_DEFAULT } from '@/services/mockDataset'
import { getInitials } from '@/lib/utils'
import type { RouteId } from '@/types/erp'

const ROUTE_TITLES: Record<RouteId, string> = {
  dashboard: 'Executive Overview',
  operations: 'Live Operations Control',
  crm: 'CRM & Lead Pipeline',
  calls: 'Call Logs & Recordings',
  followups: 'Follow-ups Queue',
  organization: 'Branches & Teams',
  analytics: 'Revenue Analytics',
  settings: 'Telephony & Permissions',
}

interface WorkspaceHeaderProps {
  onOpenCommandPalette: () => void
}

export function WorkspaceHeader({ onOpenCommandPalette }: WorkspaceHeaderProps) {
  const {
    currentUser,
    activeRoute,
    branches,
    selectedBranchFilter,
    setSelectedBranchFilter,
    permissions,
    telephony,
    triggerSimulatedIncomingCall,
    loginAsDemoRole,
    logout,
    isDemoMode,
  } = useAppStore()
  const { resolvedTheme, cycleTheme, setCustomizerOpen } = useAuraTheme()

  if (!currentUser) return null

  const activeBranch = branches.find((b) => b.id === currentUser.branchId)
  const ThemeIcon =
    resolvedTheme === 'aura-midnight' ? Moon : resolvedTheme === 'aura-zen' ? Trees : Sun

  return (
    <header className="sticky top-0 z-30 pt-3">
      <div className="flex h-14 items-center justify-between gap-3 rounded-2xl border bg-surface/90 px-3.5 shadow-[var(--shadow-subtle)] backdrop-blur-md sm:px-4">
        {/* Left: Mobile Logo + Workspace Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="md:hidden">
            <AuraLogo variant="compact" size="sm" />
          </div>

          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="hidden font-display font-semibold text-foreground sm:inline">
              MY CONNECT
            </span>
            <ChevronRight className="hidden h-3.5 w-3.5 text-muted-foreground sm:inline" />
            <span className="truncate font-medium text-muted-foreground">
              {ROUTE_TITLES[activeRoute]}
            </span>
          </div>

          {/* Branch Selector (Super Admin) or Isolated Branch Badge */}
          {permissions.canViewAllBranches ? (
            <select
              aria-label="Filter active branch"
              value={selectedBranchFilter}
              onChange={(e) => setSelectedBranchFilter(e.target.value)}
              className="hidden h-8 rounded-xl border bg-surface-muted/70 px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none lg:block"
            >
              <option value="all">All Branches ({branches.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          ) : (
            <span className="hidden items-center gap-1.5 rounded-xl border bg-surface-muted/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground lg:inline-flex">
              <Building2 className="h-3 w-3 text-primary" />
              {activeBranch?.name ?? 'Assigned Branch'}
              <Lock className="h-2.5 w-2.5 opacity-60" />
            </span>
          )}
        </div>

        {/* Center/Right: Spotlight Search + Telemetry + Actions */}
        <div className="flex items-center gap-2">
          {/* Spotlight Command Search Trigger */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex h-9 items-center gap-2 rounded-xl border bg-surface-muted/55 px-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-surface hover:text-foreground sm:w-56"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden flex-1 truncate text-left sm:inline">Search workspace...</span>
            <kbd className="hidden rounded border bg-surface px-1.5 py-0.5 font-mono text-[10px] sm:inline">
              Ctrl K
            </kbd>
          </button>

          {/* Live System Connection Status */}
          <div className="hidden xl:block">
            <LiveStatus
              label={telephony.healthStatus === 'healthy' ? 'SIP Connected' : 'SIP Degraded'}
              tone={telephony.healthStatus === 'healthy' ? 'success' : 'warning'}
              mono={`${telephony.latencyMs}ms`}
            />
          </div>

          {/* Demo Inbound Call Trigger (quick verification of incoming call UX) */}
          {isDemoMode && (
            <button
              type="button"
              onClick={triggerSimulatedIncomingCall}
              title="Simulate incoming customer call"
              className="hidden h-9 items-center gap-1.5 rounded-xl border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:border-success/40 hover:bg-success-surface/60 sm:inline-flex"
            >
              <PhoneIncoming className="h-3.5 w-3.5 text-success" />
              <span className="hidden xl:inline">Test Call</span>
            </button>
          )}

          <NotificationCenter />

          {/* Circular Reveal Theme Switcher */}
          <button
            type="button"
            onClick={(e) => cycleTheme(e)}
            aria-label="Toggle theme"
            title="Cycle theme (Aura Light / Midnight / Zen)"
            className="flex h-9 w-9 items-center justify-center rounded-xl border bg-surface text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>

          {/* User Profile & Role Switcher Menu */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="Open user profile menu"
                className="flex h-9 items-center gap-2 rounded-xl border bg-surface px-1.5 pr-2.5 transition-colors hover:bg-surface-muted"
              >
                <div
                  className="flex h-6.5 w-6.5 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                  style={{ backgroundColor: currentUser.avatarColor }}
                >
                  {getInitials(currentUser.name)}
                </div>
                <span className="hidden max-w-[100px] truncate text-xs font-medium text-foreground sm:inline">
                  {currentUser.name.split(' ')[0]}
                </span>
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 w-64 rounded-2xl border bg-surface-elevated p-2 shadow-2xl"
              >
                <div className="border-b px-2.5 py-2">
                  <p className="text-xs font-semibold text-foreground">{currentUser.name}</p>
                  <p className="text-[11px] text-muted-foreground">{currentUser.email}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="rounded-md bg-accent-surface px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                      {ROLE_PERMISSIONS_DEFAULT[currentUser.role].label}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      Ext {currentUser.extension}
                    </span>
                  </div>
                </div>

                {isDemoMode && (
                  <div className="border-b py-1.5">
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Switch Demo Role
                    </p>
                    {DEMO_ACCOUNTS.map((acc) => (
                      <DropdownMenu.Item
                        key={acc.id}
                        onClick={() => loginAsDemoRole(acc.role)}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-foreground outline-none hover:bg-surface-muted"
                      >
                        <span className="inline-flex items-center gap-2">
                          <UserCheck className="h-3.5 w-3.5 text-primary" />
                          {ROLE_PERMISSIONS_DEFAULT[acc.role].label}
                        </span>
                        {currentUser.role === acc.role && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        )}
                      </DropdownMenu.Item>
                    ))}
                  </div>
                )}

                <div className="pt-1.5">
                  <DropdownMenu.Item
                    onClick={() => setCustomizerOpen(true)}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground outline-none hover:bg-surface-muted"
                  >
                    <Palette className="h-3.5 w-3.5 text-primary" />
                    Aura Appearance Studio
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onClick={logout}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-danger outline-none hover:bg-danger-surface"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </DropdownMenu.Item>
                </div>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
    </header>
  )
}
