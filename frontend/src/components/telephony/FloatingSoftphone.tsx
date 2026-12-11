import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRightLeft,
  ChevronDown,
  Delete,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneOff,
  Play,
  X,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { useAuraMotion } from '@/components/aura/MotionProvider'
import { CallWaveform } from './CallWaveform'
import { springTransition } from '@/lib/motion'
import { cn, formatDuration, getInitials } from '@/lib/utils'

const KEYPAD_DIGITS = [
  ['1', ''],
  ['2', 'ABC'],
  ['3', 'DEF'],
  ['4', 'GHI'],
  ['5', 'JKL'],
  ['6', 'MNO'],
  ['7', 'PQRS'],
  ['8', 'TUV'],
  ['9', 'WXYZ'],
  ['*', ''],
  ['0', '+'],
  ['#', ''],
]

interface FloatingSoftphoneProps {
  expanded: boolean
  onExpandedChange: (open: boolean) => void
}

export function FloatingSoftphone({ expanded, onExpandedChange }: FloatingSoftphoneProps) {
  const {
    currentUser,
    activeCall,
    visibleLeads,
    visibleEmployees,
    telephony,
    isDemoMode,
    startOutboundCall,
    toggleMuteCall,
    toggleHoldCall,
    transferCall,
    endActiveCall,
    updateDraftCallNotes,
    updatePresence,
  } = useAppStore()
  const { isReducedMotion } = useAuraMotion()

  const [dialNumber, setDialNumber] = useState('')
  const [transferMode, setTransferMode] = useState(false)
  const [recordingConsent, setRecordingConsent] = useState(false)

  if (!currentUser) return null

  const recentContacts = visibleLeads.slice(0, 3)
  const callingBlocked =
    telephony.serviceStatus === 'configuration_required' ||
    telephony.serviceStatus === 'calling_unavailable'
  const supportsMidCall = telephony.supportsMidCallControls !== false

  const handleDialSubmit = () => {
    if (!dialNumber.trim()) return
    startOutboundCall({
      phone: dialNumber.trim(),
      recordingConsentAcknowledged: recordingConsent,
    })
    setDialNumber('')
  }

  return (
    <>
      <AnimatePresence>
        {!expanded && (
          <motion.button
            layoutId="aura-softphone-shell"
            type="button"
            onClick={() => onExpandedChange(true)}
            transition={springTransition}
            aria-label="Open Phone"
            className={cn(
              'fixed right-4 bottom-20 z-50 hidden cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2.5 shadow-[var(--shadow-float)] transition-colors md:bottom-5 md:flex',
              activeCall
                ? 'border-success/40 bg-surface-elevated text-foreground'
                : 'border-border bg-surface-elevated text-foreground hover:border-primary/40',
            )}
          >
            <div
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-xl text-white',
                activeCall ? 'bg-success' : callingBlocked ? 'bg-muted-foreground' : 'bg-primary',
              )}
            >
              <Phone className="h-4 w-4" />
            </div>
            <div className="text-left">
              <p className="text-xs font-semibold leading-tight">
                {activeCall ? activeCall.customerName : 'Phone'}
              </p>
              <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {activeCall
                  ? `${activeCall.state.replace('_', ' ')} · ${formatDuration(activeCall.elapsedSec)}`
                  : `Extension ${currentUser.extension} · ${callingBlocked ? 'Unavailable' : 'Ready'}`}
              </p>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {expanded && (
          <motion.div
            layoutId="aura-softphone-shell"
            transition={springTransition}
            role="region"
            aria-label="Phone"
            className="fixed inset-x-3 bottom-3 z-[60] flex max-h-[86dvh] flex-col overflow-hidden rounded-2xl border bg-surface-elevated shadow-[var(--shadow-float)] md:inset-x-auto md:right-5 md:bottom-5 md:w-[360px]"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    activeCall?.state === 'connected'
                      ? 'bg-success'
                      : activeCall?.state === 'on_hold'
                        ? 'bg-warning'
                        : activeCall
                          ? 'bg-primary'
                          : callingBlocked
                            ? 'bg-muted-foreground'
                            : 'bg-success',
                  )}
                />
                <span className="font-display text-xs font-semibold text-foreground">
                  Phone
                </span>
                <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  Extension {currentUser.extension}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Agent availability"
                  value={currentUser.status === 'on_call' ? 'busy' : currentUser.status}
                  onChange={(e) =>
                    void updatePresence(
                      e.target.value as 'online' | 'busy' | 'away' | 'offline',
                    )
                  }
                  className="h-7 rounded-lg border bg-surface px-2 text-[11px] font-medium text-foreground focus:border-primary focus:outline-none"
                >
                  <option value="online">Available</option>
                  <option value="busy">Busy</option>
                  <option value="away">Away</option>
                  <option value="offline">Offline</option>
                </select>
                <button
                  type="button"
                  onClick={() => onExpandedChange(false)}
                  aria-label="Minimize phone"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                >
                  <ChevronDown className="h-4 w-4 hidden md:block" />
                  <X className="h-4 w-4 md:hidden" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {activeCall ? (
                <div className="space-y-4">
                  {/* Active Call Avatar & State */}
                  <div className="flex flex-col items-center text-center">
                    <div className="relative flex h-16 w-16 items-center justify-center">
                      {!isReducedMotion && activeCall.state === 'ringing' && (
                        <motion.span
                          animate={{ scale: [1, 1.45], opacity: [0.5, 0] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                          className="absolute inset-0 rounded-2xl border-2 border-primary"
                        />
                      )}
                      <div className="relative z-10 flex h-15 w-15 items-center justify-center rounded-2xl bg-primary text-base font-bold text-primary-foreground">
                        {getInitials(activeCall.customerName)}
                      </div>
                    </div>

                    <h4 className="mt-2.5 font-display text-base font-bold text-foreground">
                      {activeCall.customerName}
                    </h4>
                    <p className="font-mono text-xs text-muted-foreground">{activeCall.phone}</p>

                    {/* Status Pill */}
                    <div className="mt-2 flex flex-col items-center gap-1.5">
                      {(activeCall.state === 'initiated' ||
                        activeCall.state === 'connecting' ||
                        activeCall.state === 'agent_ringing') && (
                        <>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-surface px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground">
                            Calling your mobile
                            <span className="inline-flex gap-0.5">
                              <span className="animate-bounce">.</span>
                              <span className="animate-bounce [animation-delay:120ms]">.</span>
                              <span className="animate-bounce [animation-delay:240ms]">.</span>
                            </span>
                          </span>
                          <p className="text-[11px] text-muted-foreground">
                            Answer the call on your registered mobile.
                          </p>
                        </>
                      )}
                      {activeCall.state === 'agent_answered' && (
                        <span className="rounded-full bg-accent-surface px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground">
                          Mobile answered &middot; Dialing customer...
                        </span>
                      )}
                      {(activeCall.state === 'customer_ringing' || activeCall.state === 'ringing') && (
                        <span className="rounded-full bg-accent-surface px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground">
                          Ringing customer number...
                        </span>
                      )}
                      {activeCall.state === 'connected' && (
                        <span className="rounded-full bg-success-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-success-foreground tabular-nums">
                          Connected &middot; {formatDuration(activeCall.elapsedSec)}
                        </span>
                      )}
                      {activeCall.state === 'on_hold' && (
                        <span className="rounded-full bg-warning-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-warning-foreground tabular-nums">
                          On hold &middot; {formatDuration(activeCall.elapsedSec)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Audio Waveform (only when browser/mock audio is active) */}
                  {supportsMidCall ? (
                    <CallWaveform
                      active={activeCall.state === 'connected' || activeCall.state === 'on_hold'}
                      paused={activeCall.onHold}
                      muted={activeCall.muted}
                      isDemoMode={isDemoMode}
                    />
                  ) : (
                    <div className="rounded-xl border bg-surface-muted/40 px-3 py-2 text-center text-[11px] text-muted-foreground">
                      Call audio runs through your registered mobile. Status updates automatically.
                    </div>
                  )}

                  {/* Live Call Notes (preserved into disposition!) */}
                  <div>
                    <textarea
                      rows={2}
                      value={activeCall.draftNotes}
                      onChange={(e) => updateDraftCallNotes(e.target.value)}
                      placeholder="Quick live call notes (synced to disposition)..."
                      className="w-full rounded-xl border bg-surface-muted/45 p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-surface focus:outline-none"
                    />
                  </div>

                  {/* Transfer Extension Selector */}
                  {transferMode && supportsMidCall && (
                    <div className="space-y-1.5 rounded-xl border bg-surface-muted/50 p-2.5">
                      <p className="text-[11px] font-semibold text-foreground">
                        Transfer to extension
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {visibleEmployees
                          .filter((e) => e.extension !== currentUser.extension)
                          .slice(0, 4)
                          .map((emp) => (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => {
                                transferCall(emp.extension)
                                setTransferMode(false)
                              }}
                              className="rounded-lg border bg-surface px-2 py-1 text-[11px] font-medium text-foreground hover:border-primary"
                            >
                              {emp.name.split(' ')[0]}{' '}
                              <span className="font-mono text-muted-foreground">
                                #{emp.extension}
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Call Controls (shown only when provider supports browser/mid-call controls) */}
                  {supportsMidCall && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={toggleMuteCall}
                      className={cn(
                        'flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[11px] font-medium transition-colors',
                        activeCall.muted
                          ? 'border-warning bg-warning-surface text-warning-foreground'
                          : 'bg-surface text-foreground hover:bg-surface-muted',
                      )}
                    >
                      {activeCall.muted ? (
                        <MicOff className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                      <span>{activeCall.muted ? 'Unmute' : 'Mute'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleHoldCall}
                      className={cn(
                        'flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[11px] font-medium transition-colors',
                        activeCall.onHold
                          ? 'border-warning bg-warning-surface text-warning-foreground'
                          : 'bg-surface text-foreground hover:bg-surface-muted',
                      )}
                    >
                      {activeCall.onHold ? (
                        <Play className="h-4 w-4" />
                      ) : (
                        <Pause className="h-4 w-4" />
                      )}
                      <span>{activeCall.onHold ? 'Resume' : 'Hold'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTransferMode((v) => !v)}
                      className={cn(
                        'flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[11px] font-medium transition-colors',
                        transferMode
                          ? 'border-primary bg-accent-surface text-accent-foreground'
                          : 'bg-surface text-foreground hover:bg-surface-muted',
                      )}
                    >
                      <ArrowRightLeft className="h-4 w-4" />
                      <span>Transfer</span>
                    </button>

                    <button
                      type="button"
                      onClick={endActiveCall}
                      className="flex flex-col items-center justify-center gap-1 rounded-xl bg-danger py-2.5 text-[11px] font-semibold text-white transition-transform hover:brightness-105 active:scale-95"
                    >
                      <PhoneOff className="h-4 w-4" />
                      <span>End</span>
                    </button>
                  </div>
                  )}
                </div>
              ) : (
                /* Idle State: Minimal Keypad + Recent Contacts */
                <div className="space-y-4">
                  {callingBlocked && (
                    <div className="rounded-xl border border-warning/35 bg-warning-surface/60 px-3 py-2 text-xs text-foreground">
                      <p className="font-semibold">
                        {telephony.serviceStatus === 'configuration_required'
                          ? 'Calling service is not configured.'
                          : 'Calling unavailable.'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {currentUser.role === 'super_admin'
                          ? 'Configure your telephony provider in Settings to enable incoming and outgoing calls.'
                          : 'Contact your administrator to enable calling.'}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-2 rounded-xl border bg-surface-muted/50 px-3 py-2">
                    <input
                      type="tel"
                      value={dialNumber}
                      onChange={(e) => setDialNumber(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleDialSubmit()
                      }}
                      placeholder="Enter phone or extension..."
                      className="w-full bg-transparent font-mono text-sm font-medium text-foreground placeholder:font-sans placeholder:text-xs placeholder:text-muted-foreground focus:outline-none"
                    />
                    {dialNumber && (
                      <button
                        type="button"
                        onClick={() => setDialNumber((prev) => prev.slice(0, -1))}
                        aria-label="Backspace digit"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Delete className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Animated Numeric Keypad */}
                  <div className="grid grid-cols-3 gap-2">
                    {KEYPAD_DIGITS.map(([digit, sub]) => (
                      <motion.button
                        key={digit}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setDialNumber((d) => d + digit)}
                        className="flex h-11 cursor-pointer flex-col items-center justify-center rounded-xl border bg-surface transition-colors hover:border-primary/40 hover:bg-surface-muted/60"
                      >
                        <span className="font-mono text-sm font-semibold text-foreground leading-none">
                          {digit}
                        </span>
                        {sub && (
                          <span className="mt-0.5 text-[9px] tracking-widest text-muted-foreground">
                            {sub}
                          </span>
                        )}
                      </motion.button>
                    ))}
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border bg-surface-muted/40 px-3 py-2 text-[11px] text-foreground">
                    <input
                      type="checkbox"
                      checked={recordingConsent}
                      onChange={(e) => setRecordingConsent(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-primary"
                    />
                    <span>Recording notice &amp; consent obtained (enable recording)</span>
                  </label>

                  <button
                    type="button"
                    disabled={!dialNumber.trim() || callingBlocked}
                    onClick={handleDialSubmit}
                    className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-success text-xs font-semibold text-white shadow-sm transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Phone className="h-4 w-4" />
                    Place call
                  </button>

                  {/* Recent Quick-Dial Contacts */}
                  <div className="border-t pt-3">
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">
                      Quick dial queue
                    </p>
                    <div className="space-y-1.5">
                      {recentContacts.map((lead) => (
                        <button
                          key={lead.id}
                          type="button"
                          onClick={() =>
                            startOutboundCall({
                              phone: lead.phone,
                              customerName: lead.name,
                              company: lead.company,
                              leadId: lead.id,
                              recordingConsentAcknowledged: recordingConsent,
                            })
                          }
                          className="flex w-full items-center justify-between rounded-xl border bg-surface px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-surface-muted/50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {lead.name}
                            </p>
                            <p className="truncate font-mono text-[10px] text-muted-foreground">
                              {lead.phone}
                            </p>
                          </div>
                          <Phone className="h-3.5 w-3.5 shrink-0 text-success" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
