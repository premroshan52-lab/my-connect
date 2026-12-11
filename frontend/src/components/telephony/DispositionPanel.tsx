import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  BadgeCheck,
  CalendarClock,
  PhoneMissed,
  PhoneOff,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAppStore } from '@/contexts/AppStoreContext'
import { SuccessAnimation } from '@/components/aura/SuccessAnimation'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { AURA_EASE } from '@/lib/motion'
import { cn, formatDuration } from '@/lib/utils'
import type { CallOutcome } from '@/types/erp'

const OUTCOMES: {
  id: CallOutcome
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string }>
  tone: string
}[] = [
  {
    id: 'interested',
    label: 'Interested',
    hint: 'Move to Interested',
    icon: ThumbsUp,
    tone: 'border-primary/40 bg-accent-surface/60 text-accent-foreground',
  },
  {
    id: 'follow_up_required',
    label: 'Follow-up Required',
    hint: 'Schedule callback',
    icon: CalendarClock,
    tone: 'border-warning/40 bg-warning-surface/70 text-warning-foreground',
  },
  {
    id: 'converted',
    label: 'Converted',
    hint: 'Mark deal won',
    icon: BadgeCheck,
    tone: 'border-success/40 bg-success-surface/70 text-success-foreground',
  },
  {
    id: 'not_interested',
    label: 'Not Interested',
    hint: 'Close opportunity',
    icon: ThumbsDown,
    tone: 'border-danger/40 bg-danger-surface/70 text-danger-foreground',
  },
  {
    id: 'no_answer',
    label: 'No Answer',
    hint: 'Retry later',
    icon: PhoneMissed,
    tone: 'border-border bg-surface-muted text-foreground',
  },
  {
    id: 'busy',
    label: 'Busy',
    hint: 'Line engaged',
    icon: PhoneOff,
    tone: 'border-border bg-surface-muted text-foreground',
  },
  {
    id: 'wrong_number',
    label: 'Wrong Number',
    hint: 'Invalid contact',
    icon: PhoneOff,
    tone: 'border-danger/30 bg-danger-surface/40 text-danger-foreground',
  },
  {
    id: 'customer_support',
    label: 'Customer Support',
    hint: 'Inbound assistance',
    icon: Sparkles,
    tone: 'border-primary/40 bg-accent-surface/60 text-accent-foreground',
  },
  {
    id: 'resolved',
    label: 'Resolved',
    hint: 'Issue closed',
    icon: BadgeCheck,
    tone: 'border-success/40 bg-success-surface/70 text-success-foreground',
  },
  {
    id: 'complaint',
    label: 'Complaint',
    hint: 'Escalation logged',
    icon: ThumbsDown,
    tone: 'border-warning/40 bg-warning-surface/70 text-warning-foreground',
  },
]

export function DispositionPanel() {
  const { pendingDispositionCall, submitCallDisposition, updateDraftCallNotes } = useAppStore()
  const [selectedOutcome, setSelectedOutcome] = useState<CallOutcome | null>(null)
  const [notes, setNotes] = useState(() => pendingDispositionCall?.draftNotes ?? '')
  const [followUpDate, setFollowUpDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600_000)
    return d.toISOString().slice(0, 16)
  })
  const [submitted, setSubmitted] = useState(false)

  if (!pendingDispositionCall) return null

  const needsFollowUp =
    selectedOutcome === 'follow_up_required' || selectedOutcome === 'interested'

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOutcome) {
      toast.error('Please select a call outcome before saving.')
      return
    }
    setSubmitted(true)
    window.setTimeout(() => {
      submitCallDisposition({
        outcome: selectedOutcome,
        notes,
        followUpAt: needsFollowUp ? new Date(followUpDate).toISOString() : undefined,
      })
      toast.success('Disposition saved — CRM pipeline, timeline & analytics updated')
    }, 850)
  }

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <motion.div
        role="dialog"
        aria-label="Call Disposition"
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.24, ease: AURA_EASE }}
        className="w-full max-w-xl rounded-t-2xl border bg-surface p-5 shadow-2xl pb-safe sm:rounded-2xl sm:p-6"
      >
        {submitted ? (
          <div className="py-10">
            <SuccessAnimation
              size={64}
              label="Call Disposition Synced"
              sublabel="Lead stage, customer history & follow-ups have been updated."
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Call Summary Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-surface-muted/55 px-4 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span className="font-display text-sm font-bold text-foreground">
                    {pendingDispositionCall.customerName}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {pendingDispositionCall.callId}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {pendingDispositionCall.phone} &middot;{' '}
                  {pendingDispositionCall.direction === 'inbound' ? 'Inbound' : 'Outbound'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                  {formatDuration(pendingDispositionCall.elapsedSec)}
                </p>
                <p className="text-[10px] text-muted-foreground">Call Duration</p>
              </div>
            </div>

            {/* Outcome Cards */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Select Outcome
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {OUTCOMES.map((item) => {
                  const Icon = item.icon
                  const active = selectedOutcome === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedOutcome(item.id)}
                      className={cn(
                        'flex cursor-pointer flex-col items-start rounded-xl border p-3 text-left transition-all',
                        active
                          ? `${item.tone} ring-2 ring-primary/40`
                          : 'border-border bg-surface hover:border-primary/35 hover:bg-surface-muted/40',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="mt-1.5 text-xs font-semibold text-foreground">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{item.hint}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Conditional Follow-up Date/Time */}
            <AnimatePresence>
              {needsFollowUp && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: AURA_EASE }}
                  className="overflow-hidden"
                >
                  <div className="rounded-xl border bg-surface-muted/40 p-3">
                    <label
                      htmlFor="disposition-followup"
                      className="mb-1.5 block text-xs font-medium text-foreground"
                    >
                      Schedule Follow-up Reminder
                    </label>
                    <input
                      id="disposition-followup"
                      type="datetime-local"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="h-9 w-full rounded-lg border bg-surface px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Preserved Call Notes */}
            <div>
              <label
                htmlFor="disposition-notes"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Call Summary Notes
              </label>
              <textarea
                id="disposition-notes"
                rows={3}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value)
                  updateDraftCallNotes(e.target.value)
                }}
                placeholder="Capture decision-maker requirements, budget, or next steps..."
                className="w-full rounded-xl border bg-surface-muted/40 p-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-surface focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-muted-foreground">
                Draft notes are preserved automatically.
              </p>
              <PremiumButton type="submit" variant="primary" size="md">
                Save &amp; Sync CRM
              </PremiumButton>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  )
}
