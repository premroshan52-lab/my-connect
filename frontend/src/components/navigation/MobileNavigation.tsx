import { CalendarClock, Kanban, LayoutDashboard, PhoneCall, Phone } from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { cn } from '@/lib/utils'
import type { RouteId } from '@/types/erp'

interface MobileNavigationProps {
  onOpenDialer: () => void
}

export function MobileNavigation({ onOpenDialer }: MobileNavigationProps) {
  const { activeRoute, setActiveRoute, visibleFollowUps } = useAppStore()
  const pendingFollowUps = visibleFollowUps.filter((f) => f.status !== 'completed').length

  const items: { id: RouteId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'crm', label: 'Leads', icon: Kanban },
    { id: 'calls', label: 'Calls', icon: PhoneCall },
    { id: 'followups', label: 'Tasks', icon: CalendarClock, badge: pendingFollowUps },
  ]

  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="fixed right-0 bottom-0 left-0 z-40 border-t bg-surface/95 px-2 pt-1.5 pb-safe backdrop-blur-md md:hidden"
    >
      <div className="flex items-center justify-around">
        {items.slice(0, 2).map((item) => {
          const Icon = item.icon
          const active = activeRoute === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveRoute(item.id)}
              className={cn(
                'flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-medium transition-colors',
                active ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          )
        })}

        {/* Central Softphone Quick Action */}
        <button
          type="button"
          onClick={onOpenDialer}
          aria-label="Open Softphone Dialer"
          className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition-transform active:scale-95"
        >
          <Phone className="h-5 w-5" />
        </button>

        {items.slice(2).map((item) => {
          const Icon = item.icon
          const active = activeRoute === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveRoute(item.id)}
              className={cn(
                'relative flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-medium transition-colors',
                active ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute top-0.5 right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-warning px-1 font-mono text-[9px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
