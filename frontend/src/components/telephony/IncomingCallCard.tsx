import { AnimatePresence, motion } from 'motion/react'
import { Building2, Phone, PhoneIncoming, PhoneOff, Smartphone, UserCheck, X } from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { useAuraMotion } from '@/components/aura/MotionProvider'
import { springTransition } from '@/lib/motion'
import { getInitials } from '@/lib/utils'

export function IncomingCallCard() {
  const {
    incomingCall,
    branches,
    leads,
    answerIncomingCall,
    declineIncomingCall,
    dismissIncomingCall,
    setSelectedLeadForDrawer,
  } = useAppStore()
  const { isReducedMotion } = useAuraMotion()

  const branch = branches.find((b) => b.id === incomingCall?.branchId)
  const matchedLead = incomingCall?.leadId
    ? leads.find((l) => l.id === incomingCall.leadId)
    : undefined

  return (
    <AnimatePresence>
      {incomingCall && (
        <motion.div
          role="alertdialog"
          aria-label={`Incoming call from ${incomingCall.customerName}`}
          initial={{ opacity: 0, y: -24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.97 }}
          transition={springTransition}
          className="fixed top-4 right-4 z-[80] w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-success/40 bg-surface-elevated p-4 shadow-2xl"
        >
          <div className="flex items-start gap-3.5">
            {/* Gentle Pulse Rings around Customer Avatar */}
            <div className="relative flex h-13 w-13 shrink-0 items-center justify-center">
              {!isReducedMotion && (
                <>
                  <motion.span
                    animate={{ scale: [1, 1.45], opacity: [0.45, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-2xl border-2 border-success"
                  />
                  <motion.span
                    animate={{ scale: [1, 1.28], opacity: [0.55, 0] }}
                    transition={{ duration: 1.8, delay: 0.5, repeat: Infinity, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-2xl border border-success"
                  />
                </>
              )}
              <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-primary-foreground">
                {getInitials(incomingCall.customerName)}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-success">
                  <PhoneIncoming className="h-3.5 w-3.5" />
                  <span>Incoming Call</span>
                  <span className="rounded bg-success/15 px-1.5 py-0.5 text-[10px] capitalize">
                    {(incomingCall.status ?? 'ringing').replace(/_/g, ' ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={dismissIncomingCall}
                  aria-label="Dismiss incoming call banner"
                  className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-0.5 truncate font-display text-sm font-bold text-foreground">
                {incomingCall.customerName}
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {incomingCall.phone}
                {incomingCall.company ? ` · ${incomingCall.company}` : ''}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-primary" />
                  {incomingCall.branchName ?? branch?.name ?? 'Central Trunk'} &middot; Ext {incomingCall.extension}
                </span>
                {incomingCall.routingStrategy && (
                  <span className="inline-flex items-center gap-1 text-primary">
                    <UserCheck className="h-3 w-3" />
                    {incomingCall.routingStrategy.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {incomingCall.isSimulated ? (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={declineIncomingCall}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-danger/30 bg-danger-surface text-xs font-semibold text-danger-foreground transition-colors hover:bg-danger hover:text-white"
              >
                <PhoneOff className="h-4 w-4" />
                Decline
              </button>
              <button
                type="button"
                onClick={answerIncomingCall}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-success text-xs font-semibold text-white shadow-sm transition-transform hover:brightness-105 active:scale-[0.98]"
              >
                <Phone className="h-4 w-4" />
                Answer
              </button>
            </div>
          ) : (
            <div className="mt-3.5 space-y-2">
              <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-xs font-medium text-success-foreground">
                <Smartphone className="h-4 w-4 shrink-0 text-success" />
                <span>Answer this call on your registered mobile.</span>
              </div>
              {matchedLead && (
                <button
                  type="button"
                  onClick={() => setSelectedLeadForDrawer(matchedLead)}
                  className="inline-flex h-8 w-full cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                >
                  Open CRM Lead Record
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
