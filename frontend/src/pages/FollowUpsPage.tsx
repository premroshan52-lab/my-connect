import { useMemo, useState } from 'react'
import { CalendarClock, CheckCircle2, Clock, Phone, Plus } from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { AnimatedTabs } from '@/components/ui/AnimatedTabs'
import { AnimatedDialog } from '@/components/ui/AnimatedDialog'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { EmptyState } from '@/components/aura/EmptyState'
import { cn, formatDateTime } from '@/lib/utils'

export function FollowUpsPage() {
  const {
    currentUser,
    visibleFollowUps,
    visibleLeads,
    toggleFollowUpComplete,
    addFollowUp,
    startOutboundCall,
  } = useAppStore()

  const [tab, setTab] = useState<'all' | 'pending' | 'overdue' | 'completed'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedLeadId, setSelectedLeadId] = useState(visibleLeads[0]?.id ?? '')
  const [scheduledFor, setScheduledFor] = useState(() =>
    new Date(Date.now() + 4 * 3600_000).toISOString().slice(0, 16),
  )
  const [note, setNote] = useState('')

  const filtered = useMemo(() => {
    if (tab === 'all') return visibleFollowUps
    return visibleFollowUps.filter((f) => f.status === tab)
  }, [visibleFollowUps, tab])

  const counts = useMemo(
    () => ({
      all: visibleFollowUps.length,
      pending: visibleFollowUps.filter((f) => f.status === 'pending').length,
      overdue: visibleFollowUps.filter((f) => f.status === 'overdue').length,
      completed: visibleFollowUps.filter((f) => f.status === 'completed').length,
    }),
    [visibleFollowUps],
  )

  return (
    <AnimatedPage className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Follow-ups &amp; Callbacks
          </h1>
          <p className="text-xs text-muted-foreground">
            Stay ahead of scheduled customer commitments and SLA callback windows
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AnimatedTabs
            layoutId="followups-filter-tabs"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'all', label: 'All', badge: counts.all },
              { id: 'pending', label: 'Pending', badge: counts.pending },
              { id: 'overdue', label: 'Overdue', badge: counts.overdue },
              { id: 'completed', label: 'Completed', badge: counts.completed },
            ]}
          />
          <PremiumButton
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setModalOpen(true)}
          >
            Schedule Follow-up
          </PremiumButton>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          variant="followups"
          title="No follow-ups in this view"
          description="You are completely caught up on scheduled callbacks for this filter."
          action={
            <PremiumButton variant="outline" onClick={() => setModalOpen(true)}>
              Schedule a Callback
            </PremiumButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((fu) => (
            <div
              key={fu.id}
              className={cn(
                'flex flex-col justify-between rounded-2xl border bg-surface p-4 shadow-[var(--shadow-subtle)] transition-colors',
                fu.status === 'overdue' && 'border-danger/35',
                fu.status === 'completed' && 'opacity-70',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-foreground">
                      {fu.customerName}
                    </h3>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                        fu.status === 'overdue' && 'bg-danger-surface text-danger-foreground',
                        fu.status === 'pending' && 'bg-warning-surface text-warning-foreground',
                        fu.status === 'completed' && 'bg-success-surface text-success-foreground',
                      )}
                    >
                      {fu.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {fu.company} &middot; <span className="font-mono">{fu.phone}</span>
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 font-mono text-[11px] text-foreground">
                  <Clock className="h-3 w-3 text-primary" />
                  {formatDateTime(fu.scheduledFor)}
                </span>
              </div>

              <p className="mt-3 rounded-xl bg-surface-muted/45 p-3 text-xs text-foreground">
                {fu.note}
              </p>

              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] capitalize text-muted-foreground">
                  <CalendarClock className="h-3.5 w-3.5" /> {fu.priority} priority
                </span>
                <div className="flex items-center gap-2">
                  <PremiumButton
                    size="sm"
                    variant="outline"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                    onClick={() => toggleFollowUpComplete(fu.id)}
                  >
                    {fu.status === 'completed' ? 'Reopen' : 'Mark Done'}
                  </PremiumButton>
                  <PremiumButton
                    size="sm"
                    variant="success"
                    leftIcon={<Phone className="h-3.5 w-3.5" />}
                    onClick={() =>
                      startOutboundCall({
                        phone: fu.phone,
                        customerName: fu.customerName,
                        company: fu.company,
                        leadId: fu.leadId,
                      })
                    }
                  >
                    Call Now
                  </PremiumButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatedDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Schedule New Follow-up"
        description="Assign a reminder callback linked to an active CRM lead."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!currentUser) return
            const lead = visibleLeads.find((l) => l.id === selectedLeadId) ?? visibleLeads[0]
            if (!lead) return
            addFollowUp({
              leadId: lead.id,
              customerName: lead.name,
              company: lead.company,
              phone: lead.phone,
              branchId: lead.branchId,
              assignedToId: currentUser.id,
              scheduledFor: new Date(scheduledFor).toISOString(),
              priority: lead.priority,
              note: note.trim() || 'Scheduled outbound follow-up call.',
            })
            setNote('')
            setModalOpen(false)
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Lead / Customer</label>
            <select
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
              className="h-9 w-full rounded-xl border bg-surface px-3 text-xs focus:border-primary focus:outline-none"
            >
              {visibleLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} — {l.company}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Date &amp; Time</label>
            <input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Callback Objective</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Outline pricing discussion or technical review items..."
              className="w-full rounded-xl border bg-surface p-3 text-xs focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <PremiumButton variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </PremiumButton>
            <PremiumButton type="submit" variant="primary">
              Save Reminder
            </PremiumButton>
          </div>
        </form>
      </AnimatedDialog>
    </AnimatedPage>
  )
}
