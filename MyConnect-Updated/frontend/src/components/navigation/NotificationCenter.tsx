import { AnimatePresence, motion } from 'motion/react'
import * as Popover from '@radix-ui/react-popover'
import {
  Bell,
  CalendarClock,
  CheckCheck,
  Info,
  PhoneIncoming,
  ShieldAlert,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { EmptyState } from '@/components/aura/EmptyState'
import { AURA_EASE } from '@/lib/motion'
import { cn, formatRelativeTime } from '@/lib/utils'
import type { AppNotification } from '@/types/erp'

const KIND_META: Record<
  AppNotification['kind'],
  { icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  success: { icon: Sparkles, tone: 'bg-success-surface text-success-foreground' },
  info: { icon: Info, tone: 'bg-accent-surface text-accent-foreground' },
  warning: { icon: ShieldAlert, tone: 'bg-warning-surface text-warning-foreground' },
  error: { icon: ShieldAlert, tone: 'bg-danger-surface text-danger-foreground' },
  incoming_call: { icon: PhoneIncoming, tone: 'bg-success-surface text-success-foreground' },
  lead_assigned: { icon: UserPlus, tone: 'bg-accent-surface text-accent-foreground' },
  follow_up: { icon: CalendarClock, tone: 'bg-warning-surface text-warning-foreground' },
}

export function NotificationCenter() {
  const {
    visibleNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveRoute,
  } = useAppStore()

  const unreadCount = visibleNotifications.filter((n) => !n.read).length

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border bg-surface text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <Bell className="h-4 w-4" />
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-bold text-primary-foreground"
              >
                {unreadCount}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[340px] max-w-[92vw] overflow-hidden rounded-2xl border bg-surface-elevated shadow-2xl outline-none"
        >
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.18, ease: AURA_EASE }}
          >
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-foreground">
                  Notifications
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {unreadCount} unread update{unreadCount === 1 ? '' : 's'}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-primary hover:bg-accent-surface"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-[360px] divide-y overflow-y-auto">
              {visibleNotifications.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    variant="notifications"
                    title="All caught up"
                    description="No active branch alerts or follow-up reminders right now."
                    className="border-0 py-6"
                  />
                </div>
              ) : (
                visibleNotifications.map((item) => {
                  const meta = KIND_META[item.kind]
                  const Icon = meta.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(item.id)
                        if (item.actionRoute) setActiveRoute(item.actionRoute)
                      }}
                      className={cn(
                        'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-muted/60',
                        !item.read && 'bg-accent-surface/20',
                      )}
                    >
                      <div
                        className={cn(
                          'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                          meta.tone,
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {item.title}
                          </p>
                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                            {formatRelativeTime(item.timestamp)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                          {item.message}
                        </p>
                      </div>
                      {!item.read && (
                        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </motion.div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
