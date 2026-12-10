import React, { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  Building2,
  CalendarClock,
  Command,
  LayoutDashboard,
  Palette,
  Phone,
  PhoneIncoming,
  Search,
  Sparkles,
  User,
  Users,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { useAuraTheme } from '@/components/aura/ThemeProvider'
import { AURA_EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'
import type { RouteId } from '@/types/erp'

interface CommandEntry {
  id: string
  category: 'Pages' | 'Leads & Customers' | 'Employees' | 'Branches' | 'Follow-ups' | 'Actions'
  title: string
  subtitle: string
  icon: React.ReactNode
  onSelect: () => void
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const {
    currentUser,
    permissions,
    visibleBranches,
    visibleEmployees,
    visibleLeads,
    visibleFollowUps,
    setActiveRoute,
    setSelectedLeadForDrawer,
    setSelectedBranchFilter,
    startOutboundCall,
    triggerSimulatedIncomingCall,
  } = useAppStore()
  const { setCustomizerOpen, cycleTheme } = useAuraTheme()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (open) {
          setQuery('')
          setSelectedIndex(0)
        }
        onOpenChange(!open)
      } else if (e.key === 'Escape' && open) {
        setQuery('')
        setSelectedIndex(0)
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  const closePalette = () => {
    setQuery('')
    setSelectedIndex(0)
    onOpenChange(false)
  }

  const entries = useMemo<CommandEntry[]>(() => {
    if (!currentUser) return []

    const pageRoutes: { id: RouteId; label: string; desc: string; show: boolean }[] = [
      { id: 'dashboard', label: 'Overview Dashboard', desc: 'Bento telemetry & KPIs', show: true },
      {
        id: 'operations',
        label: 'Live Operations Control Center',
        desc: 'Real-time PBX & branch aura',
        show: permissions.canViewLiveOperations,
      },
      { id: 'crm', label: 'CRM Pipeline & Leads', desc: 'Table, Kanban & CSV import', show: true },
      {
        id: 'calls',
        label: permissions.canAccessRecordings ? 'Calls & Encrypted Vault' : 'Call History',
        desc: 'Logs & outcomes',
        show: true,
      },
      { id: 'followups', label: 'Follow-ups Schedule', desc: 'Callbacks & SLAs', show: true },
      {
        id: 'organization',
        label: 'Organization & Teams',
        desc: 'Branches, squads & extensions',
        show: currentUser.role !== 'employee',
      },
      { id: 'analytics', label: 'Analytics & Reports', desc: 'Conversion & funnel insights', show: true },
      { id: 'settings', label: 'Settings & Permissions', desc: 'Telephony & RBAC', show: true },
    ]

    const list: CommandEntry[] = [
      ...pageRoutes
        .filter((p) => p.show)
        .map((p) => ({
          id: `page-${p.id}`,
          category: 'Pages' as const,
          title: p.label,
          subtitle: p.desc,
          icon: <LayoutDashboard className="h-4 w-4 text-primary" />,
          onSelect: () => {
            setActiveRoute(p.id)
            onOpenChange(false)
          },
        })),
      {
        id: 'act-incoming',
        category: 'Actions',
        title: 'Simulate Incoming Call',
        subtitle: 'Test incoming call card & softphone workflow',
        icon: <PhoneIncoming className="h-4 w-4 text-success" />,
        onSelect: () => {
          triggerSimulatedIncomingCall()
          onOpenChange(false)
        },
      },
      {
        id: 'act-theme',
        category: 'Actions',
        title: 'Cycle Aura Theme',
        subtitle: 'Switch between Light, Midnight & Zen',
        icon: <Sparkles className="h-4 w-4 text-primary" />,
        onSelect: () => {
          cycleTheme()
          onOpenChange(false)
        },
      },
      {
        id: 'act-appearance',
        category: 'Actions',
        title: 'Open Aura Appearance Studio',
        subtitle: 'Customize accent, density & reduced motion',
        icon: <Palette className="h-4 w-4 text-primary" />,
        onSelect: () => {
          setCustomizerOpen(true)
          onOpenChange(false)
        },
      },
      ...visibleLeads.slice(0, 8).map((lead) => ({
        id: `lead-${lead.id}`,
        category: 'Leads & Customers' as const,
        title: `${lead.name} · ${lead.company}`,
        subtitle: `${lead.phone} · Stage: ${lead.stage.replace('_', ' ')}`,
        icon: <User className="h-4 w-4 text-aura-mint" />,
        onSelect: () => {
          setActiveRoute('crm')
          setSelectedLeadForDrawer(lead)
          onOpenChange(false)
        },
      })),
      ...visibleEmployees.slice(0, 6).map((emp) => ({
        id: `emp-${emp.id}`,
        category: 'Employees' as const,
        title: `${emp.name} (Ext ${emp.extension})`,
        subtitle: `${emp.status.replace('_', ' ')} · ${emp.callsToday} calls today`,
        icon: <Users className="h-4 w-4 text-primary" />,
        onSelect: () => {
          if (currentUser.role !== 'employee') {
            setActiveRoute('organization')
          } else {
            startOutboundCall({ phone: emp.extension, customerName: emp.name })
          }
          onOpenChange(false)
        },
      })),
      ...visibleBranches.map((br) => ({
        id: `br-${br.id}`,
        category: 'Branches' as const,
        title: `${br.name} (${br.code})`,
        subtitle: `${br.city} · Slot #${br.virtualNumberSlot} · ${br.activeAgents}/${br.totalAgents} online`,
        icon: <Building2 className="h-4 w-4 text-warning" />,
        onSelect: () => {
          if (permissions.canViewAllBranches) {
            setSelectedBranchFilter(br.id)
          }
          setActiveRoute('dashboard')
          onOpenChange(false)
        },
      })),
      ...visibleFollowUps
        .filter((f) => f.status !== 'completed')
        .slice(0, 5)
        .map((fu) => ({
          id: `fu-${fu.id}`,
          category: 'Follow-ups' as const,
          title: `Follow-up: ${fu.customerName}`,
          subtitle: `${fu.company} · ${fu.note}`,
          icon: <CalendarClock className="h-4 w-4 text-warning" />,
          onSelect: () => {
            setActiveRoute('followups')
            onOpenChange(false)
          },
        })),
    ]

    return list
  }, [
    currentUser,
    permissions,
    visibleBranches,
    visibleEmployees,
    visibleLeads,
    visibleFollowUps,
    setActiveRoute,
    setSelectedLeadForDrawer,
    setSelectedBranchFilter,
    triggerSimulatedIncomingCall,
    cycleTheme,
    setCustomizerOpen,
    startOutboundCall,
    onOpenChange,
  ])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return entries.slice(0, 14)
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.subtitle.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q),
    )
  }, [entries, query])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault()
      filtered[selectedIndex].onSelect()
    }
  }

  // Group filtered items cleanly
  const grouped = useMemo(() => {
    const map = new Map<string, CommandEntry[]>()
    filtered.forEach((item) => {
      const existing = map.get(item.category) ?? []
      existing.push(item)
      map.set(item.category, existing)
    })
    return Array.from(map.entries())
  }, [filtered])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: AURA_EASE }}
            onClick={closePalette}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-label="Spotlight Command Palette"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.2, ease: AURA_EASE }}
            onKeyDown={handleKeyDown}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border bg-surface-elevated shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b px-4 py-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setSelectedIndex(0)
                }}
                placeholder="Search pages, leads, extensions, branches, or actions..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <kbd className="rounded-md border bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                ESC
              </kbd>
            </div>

            <div className="max-h-[380px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  No results found for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                grouped.map(([category, items]) => (
                  <div key={category} className="mb-2">
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {category}
                    </p>
                    {items.map((item) => {
                      const flatIdx = filtered.indexOf(item)
                      const active = flatIdx === selectedIndex
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setSelectedIndex(flatIdx)}
                          onClick={item.onSelect}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors',
                            active ? 'bg-accent-surface text-foreground' : 'hover:bg-surface-muted/60',
                          )}
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-surface">
                            {item.icon}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {item.subtitle}
                            </p>
                          </div>
                          {active && <ArrowRight className="h-3.5 w-3.5 text-primary" />}
                        </button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t bg-surface-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border bg-surface px-1 text-[10px]">&uarr;&darr;</kbd> Navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border bg-surface px-1 text-[10px]">&crarr;</kbd> Select
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                <Command className="h-3 w-3" /> K Spotlight &middot;{' '}
                <Phone className="h-3 w-3 text-success" /> Ready
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
