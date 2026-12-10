import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Building2,
  ChevronRight,
  Lock,
  LogOut,
  Moon,
  Palette,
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
  dashboard: 'Overview',
  operations: 'Live operations',
  crm: 'CRM pipeline',
  calls: 'Call history',
  followups: 'Follow-ups',
  organization: 'Organization',
  analytics: 'Analytics',
  settings: 'Settings',
}

const SHOW_DEV_ROLE_SWITCH =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true'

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
    loginAsDemoRole,
    logout,
  } = useAppStore()
  const { resolvedTheme, cycleTheme, setCustomizerOpen } = useAuraTheme()

  if (!currentUser) return null

  const activeBranch = branches.find((b) => b.id === currentUser.branchId)
  const ThemeIcon =
    resolvedTheme === 'aura-midnight' ? Moon : resolvedTheme === 'aura-zen' ? Trees : Sun

  const serviceStatus = telephony.serviceStatus ?? (telephony.isSimulated ? 'simulation_mode' : 'configuration_required')
  const callingStatusLabel =
    telephony.statusLabel ??
    (serviceStatus === 'calling_available'
      ? 'Calling available'
      : serviceStatus === 'simulation_mode'
        ? 'Simulation mode'
        : serviceStatus === 'calling_unavailable'
          ? 'Calling unavailable'
          : 'Configuration required')

  const callingTone =
    serviceStatus === 'calling_available'
      ? 'success'
      : serviceStatus === 'simulation_mode'
        ? 'primary'
        : serviceStatus === 'configuration_required'
          ? 'warning'
          : 'danger'

  return (
    <header className="sticky top-0 z-30 pt-3">
      <div className="flex h-14 items-center justify-between gap-3 rounded-2xl border bg-surface/95 px-3.5 shadow-[var(--shadow-subtle)] backdrop-blur-md sm:px-4">
        {/* Left: Mobile Logo + Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="md:hidden">
            <AuraLogo variant="compact" size="sm" />
          </div>

          <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
            <span className="hidden font-semibold text-foreground sm:inline">MY CONNECT</span>
            <ChevronRight className="hidden h-3.5 w-3.5 text-muted-foreground sm:inline" />
            <span className="truncate font-medium text-muted-foreground">
              {ROUTE_TITLES[activeRoute]}
            </span>
          </div>

          {permissions.canViewAllBranches ? (
            <select
              aria-label="Filter active branch"
              value={selectedBranchFilter}
              onChange={(e) => setSelectedBranchFilter(e.target.value)}
              className="hidden h-8 rounded-xl border bg-surface-muted/70 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none lg:block"
            >
              <option value="all">All branches ({branches.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          ) : (
            <span className="hidden items-center gap-1.5 rounded-xl border bg-surface-muted/60 px-2.5 py-1 text-[12px] font-medium text-muted-foreground lg:inline-flex">
              <Building2 className="h-3.5 w-3.5 text-primary" />
              <span>{activeBranch?.name ?? 'Assigned branch'}</span>
              <Lock className="h-3 w-3 opacity-60" />
            </span>
          )}
        </div>

        {/* Right: Search + Verified Calling Status + Notifications + Theme + Profile */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex h-9 items-center gap-2 rounded-xl border bg-surface-muted/55 px-2.5 text-[13px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-surface hover:text-foreground sm:w-56"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden flex-1 truncate text-left sm:inline">Search workspace...</span>
            <kbd className="hidden rounded border bg-surface px-1.5 py-0.5 font-mono text-[10px] sm:inline">
              Ctrl K
            </kbd>
          </button>

          <div className="hidden xl:block">
            <LiveStatus
              label={callingStatusLabel}
              tone={callingTone}
              pulse={serviceStatus === 'calling_available'}
            />
          </div>

          <NotificationCenter />

          <button
            type="button"
            onClick={(e) => cycleTheme(e)}
            aria-label="Switch theme"
            title="Switch theme (Light / Midnight / Zen)"
            className="flex h-9 w-9 items-center justify-center rounded-xl border bg-surface text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>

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
                <span className="hidden max-w-[110px] truncate text-[13px] font-medium text-foreground sm:inline">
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
                  <p className="text-[13px] font-semibold text-foreground">{currentUser.name}</p>
                  <p className="text-[12px] text-muted-foreground">{currentUser.email}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="rounded-md bg-accent-surface px-1.5 py-0.5 text-[11px] font-medium text-accent-foreground">
                      {ROLE_PERMISSIONS_DEFAULT[currentUser.role].label}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      Extension {currentUser.extension}
                    </span>
                  </div>
                </div>

                {SHOW_DEV_ROLE_SWITCH && (
                  <div className="border-b py-1.5">
                    <p className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                      Development role switcher
                    </p>
                    {DEMO_ACCOUNTS.map((acc) => (
                      <DropdownMenu.Item
                        key={acc.id}
                        onClick={() => loginAsDemoRole(acc.role)}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-[12px] text-foreground outline-none hover:bg-surface-muted"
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
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-foreground outline-none hover:bg-surface-muted"
                  >
                    <Palette className="h-3.5 w-3.5 text-primary" />
                    Appearance settings
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onClick={logout}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-danger outline-none hover:bg-danger-surface"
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
