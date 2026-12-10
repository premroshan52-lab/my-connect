import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import * as Tooltip from '@radix-ui/react-tooltip'
import {
  BarChart3,
  Building2,
  CalendarClock,
  ChevronRight,
  Kanban,
  LayoutDashboard,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  Radio,
  Settings2,
  Sun,
  Trees,
} from 'lucide-react'
import { AuraLogo } from '@/components/aura/AuraLogo'
import { useAuraTheme } from '@/components/aura/ThemeProvider'
import { useAppStore } from '@/contexts/AppStoreContext'
import { AnimatedNavIndicator } from './AnimatedNavIndicator'
import { AURA_EASE, springTransition } from '@/lib/motion'
import { cn, getInitials } from '@/lib/utils'
import type { RouteId } from '@/types/erp'

interface NavItem {
  id: RouteId
  label: string
  icon: React.ComponentType<{ className?: string }>
  group: 'Command' | 'Revenue' | 'Enterprise'
  badge?: string | number
  submenu?: { label: string; hint: string }[]
}

export function FloatingNavigation() {
  const [expanded, setExpanded] = useState(false)
  const [hoveredSubmenuId, setHoveredSubmenuId] = useState<RouteId | null>(null)
  const { resolvedTheme, cycleTheme, setCustomizerOpen } = useAuraTheme()
  const {
    currentUser,
    activeRoute,
    setActiveRoute,
    permissions,
    visibleFollowUps,
    visibleLeads,
  } = useAppStore()

  if (!currentUser) return null

  const pendingFollowUps = visibleFollowUps.filter((f) => f.status !== 'completed').length

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Overview',
      icon: LayoutDashboard,
      group: 'Command',
    },
    ...(permissions.canViewLiveOperations
      ? [
          {
            id: 'operations' as RouteId,
            label: 'Live Operations',
            icon: Radio,
            group: 'Command' as const,
            badge: 'LIVE',
          },
        ]
      : []),
    {
      id: 'crm',
      label: 'CRM Pipeline',
      icon: Kanban,
      group: 'Revenue',
      badge: visibleLeads.length,
      submenu: [
        { label: 'Lead Table & Bulk Ops', hint: 'Filter & assign' },
        { label: 'Drag & Drop Board', hint: '6 pipeline stages' },
        ...(permissions.canImportLeads
          ? [{ label: 'Excel / CSV Import', hint: 'Batch ingestion' }]
          : []),
      ],
    },
    {
      id: 'calls',
      label: permissions.canAccessRecordings ? 'Calls & Vault' : 'Call History',
      icon: PhoneCall,
      group: 'Revenue',
    },
    {
      id: 'followups',
      label: 'Follow-ups',
      icon: CalendarClock,
      group: 'Revenue',
      badge: pendingFollowUps > 0 ? pendingFollowUps : undefined,
    },
    ...(currentUser.role !== 'employee'
      ? [
          {
            id: 'organization' as RouteId,
            label: 'Organization',
            icon: Building2,
            group: 'Enterprise' as const,
            submenu: [
              { label: 'Branches & Nodes', hint: permissions.canViewAllBranches ? 'All sites' : 'Isolated' },
              { label: 'Teams & Squads', hint: 'Capacity & targets' },
              { label: 'Agents & Extensions', hint: 'Live presence' },
            ],
          },
        ]
      : []),
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      group: 'Enterprise',
    },
    {
      id: 'settings',
      label: permissions.canConfigureTelephony ? 'Telephony & RBAC' : 'Preferences',
      icon: Settings2,
      group: 'Enterprise',
    },
  ]

  const groups: ('Command' | 'Revenue' | 'Enterprise')[] = ['Command', 'Revenue', 'Enterprise']
  const ThemeIcon =
    resolvedTheme === 'aura-midnight' ? Moon : resolvedTheme === 'aura-zen' ? Trees : Sun

  return (
    <Tooltip.Provider delayDuration={180}>
      <motion.aside
        initial={false}
        animate={{ width: expanded ? 248 : 72 }}
        transition={springTransition}
        aria-label="Primary Workspace Navigation"
        className="fixed top-3 bottom-3 left-3 z-40 hidden flex-col rounded-2xl border bg-surface/95 shadow-[var(--shadow-card)] backdrop-blur-md md:flex"
      >
        {/* Brand Header & Expand Toggle */}
        <div className="flex h-16 items-center justify-between border-b px-3.5">
          <div className="flex min-w-0 items-center gap-2.5 overflow-hidden">
            <AuraLogo variant={expanded ? 'full' : 'compact'} size="sm" />
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Collapse navigation rail' : 'Expand navigation rail'}
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground',
              !expanded && 'absolute -right-3.5 top-5 border bg-surface shadow-sm',
            )}
          >
            {expanded ? (
              <PanelLeftClose className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Workspace Info Strip when Expanded */}
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: AURA_EASE }}
              className="overflow-hidden border-b px-3.5 py-2.5"
            >
              <div className="rounded-xl bg-surface-muted/65 px-2.5 py-2">
                <p className="truncate text-[12px] font-semibold text-foreground">
                  {currentUser.organization?.name ?? 'MY CONNECT'}
                </p>
                <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                  Extension {currentUser.extension} &middot; {currentUser.title}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Grouped Navigation Items */}
        <nav className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-2.5 py-3">
          {groups.map((group) => {
            const items = navItems.filter((item) => item.group === group)
            if (items.length === 0) return null
            return (
              <div key={group} className="space-y-1">
                {expanded && (
                  <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                    {group}
                  </p>
                )}
                {items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeRoute === item.id

                  const buttonNode = (
                    <div
                      key={item.id}
                      className="relative"
                      onMouseEnter={() => item.submenu && setHoveredSubmenuId(item.id)}
                      onMouseLeave={() => setHoveredSubmenuId(null)}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveRoute(item.id)}
                        className={cn(
                          'relative flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-xs font-medium transition-colors',
                          !expanded && 'justify-center px-0',
                          isActive
                            ? 'text-accent-foreground'
                            : 'text-muted-foreground hover:bg-surface-muted/60 hover:text-foreground',
                        )}
                      >
                        {isActive && <AnimatedNavIndicator />}
                        <span className="relative z-10 flex shrink-0 items-center justify-center">
                          <Icon className="h-[18px] w-[18px]" />
                        </span>
                        {expanded && (
                          <>
                            <span className="relative z-10 flex-1 truncate">{item.label}</span>
                            {item.badge !== undefined && (
                              <span
                                className={cn(
                                  'relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none',
                                  item.badge === 'LIVE'
                                    ? 'bg-success-surface text-success-foreground'
                                    : isActive
                                      ? 'bg-primary text-primary-foreground'
                                      : 'bg-surface-muted text-muted-foreground',
                                )}
                              >
                                {item.badge}
                              </span>
                            )}
                            {item.submenu && (
                              <ChevronRight className="relative z-10 h-3.5 w-3.5 opacity-55" />
                            )}
                          </>
                        )}
                      </button>

                      {/* Floating Contextual Submenu */}
                      <AnimatePresence>
                        {item.submenu && hoveredSubmenuId === item.id && (
                          <motion.div
                            initial={{ opacity: 0, x: -6, scale: 0.97 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: -6, scale: 0.97 }}
                            transition={{ duration: 0.16, ease: AURA_EASE }}
                            className="absolute top-0 left-full z-50 ml-2.5 w-52 rounded-xl border bg-surface-elevated p-2 shadow-xl"
                          >
                            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {item.label}
                            </p>
                            <div className="mt-1 space-y-0.5">
                              {item.submenu.map((sub, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => {
                                    setActiveRoute(item.id)
                                    setHoveredSubmenuId(null)
                                  }}
                                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-surface-muted"
                                >
                                  <span>{sub.label}</span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {sub.hint}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )

                  if (!expanded) {
                    return (
                      <Tooltip.Root key={item.id}>
                        <Tooltip.Trigger asChild>{buttonNode}</Tooltip.Trigger>
                        <Tooltip.Portal>
                          <Tooltip.Content
                            side="right"
                            sideOffset={10}
                            className="z-50 rounded-lg border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-foreground shadow-lg"
                          >
                            {item.label}
                          </Tooltip.Content>
                        </Tooltip.Portal>
                      </Tooltip.Root>
                    )
                  }

                  return buttonNode
                })}
              </div>
            )
          })}
        </nav>

        {/* Bottom Theme Controls & User Avatar */}
        <div className="space-y-2 border-t p-2.5">
          <div className={cn('flex items-center gap-1.5', expanded ? 'justify-between' : 'flex-col')}>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  onClick={(e) => cycleTheme(e)}
                  aria-label="Switch Aura Theme"
                  className={cn(
                    'flex h-9 items-center justify-center gap-2 rounded-xl border bg-surface-muted/60 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted',
                    expanded ? 'flex-1 px-2.5' : 'w-10',
                  )}
                >
                  <ThemeIcon className="h-4 w-4 text-primary" />
                  {expanded && <span className="truncate">Cycle Theme</span>}
                </button>
              </Tooltip.Trigger>
              {!expanded && (
                <Tooltip.Portal>
                  <Tooltip.Content
                    side="right"
                    sideOffset={10}
                    className="z-50 rounded-lg border bg-surface-elevated px-2.5 py-1.5 text-xs text-foreground shadow-lg"
                  >
                    Switch Theme
                  </Tooltip.Content>
                </Tooltip.Portal>
              )}
            </Tooltip.Root>

            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  onClick={() => setCustomizerOpen(true)}
                  aria-label="Open Theme Customizer"
                  className="flex h-9 w-10 shrink-0 items-center justify-center rounded-xl border bg-surface text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  <Palette className="h-4 w-4" />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="right"
                  sideOffset={10}
                  className="z-50 rounded-lg border bg-surface-elevated px-2.5 py-1.5 text-xs text-foreground shadow-lg"
                >
                  Aura Appearance
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </div>

          <div
            className={cn(
              'flex items-center gap-2.5 rounded-xl bg-surface-muted/50 p-1.5',
              !expanded && 'justify-center',
            )}
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: currentUser.avatarColor }}
            >
              {getInitials(currentUser.name)}
            </div>
            {expanded && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {currentUser.name}
                </p>
                <p className="truncate text-[10px] text-muted-foreground">{currentUser.title}</p>
              </div>
            )}
          </div>
        </div>
      </motion.aside>
    </Tooltip.Provider>
  )
}
