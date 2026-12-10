import { useState } from 'react'
import {
  Lock,
  Pause,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  Play,
  ShieldAlert,
  Volume2,
} from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { isBackendConfigured } from '@/services/api'
import { recordingService } from '@/services/recording.service'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { PremiumDataTable, type DataTableColumn } from '@/components/ui/PremiumDataTable'
import { SlideDrawer } from '@/components/ui/SlideDrawer'
import { CallWaveform } from '@/components/telephony/CallWaveform'
import { cn, formatDuration, formatRelativeTime } from '@/lib/utils'
import type { CallRecord } from '@/types/erp'

export function CallsAndRecordingsPage() {
  const { visibleCalls, permissions, isDemoMode, startOutboundCall } = useAppStore()
  const [selectedCall, setSelectedCall] = useState<CallRecord | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null)

  const openCallDetails = async (call: CallRecord) => {
    setSelectedCall(call)
    setIsPlaying(false)
    setPlaybackUrl(null)
    if (isBackendConfigured && permissions.canAccessRecordings && call.recordingId) {
      const url = await recordingService.getPlaybackUrl(call.recordingId).catch(() => null)
      if (url) setPlaybackUrl(url)
    }
  }

  const columns: DataTableColumn<CallRecord>[] = [
    {
      id: 'ref',
      header: 'Call ID',
      sortable: true,
      accessor: (r) => r.callRef,
      cell: (r) => (
        <div className="flex items-center gap-2">
          {r.direction === 'inbound' ? (
            <PhoneIncoming className="h-3.5 w-3.5 text-success" />
          ) : (
            <PhoneOutgoing className="h-3.5 w-3.5 text-primary" />
          )}
          <span className="font-mono text-xs font-semibold text-foreground">{r.callRef}</span>
        </div>
      ),
    },
    {
      id: 'customer',
      header: 'Customer',
      sortable: true,
      accessor: (r) => r.customerName,
      cell: (r) => (
        <div>
          <p className="font-semibold text-foreground">{r.customerName}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{r.phone}</p>
        </div>
      ),
    },
    {
      id: 'agent',
      header: 'Agent & Extension',
      sortable: true,
      accessor: (r) => r.agentName,
      cell: (r) => (
        <div>
          <p className="text-xs text-foreground">{r.agentName}</p>
          <p className="font-mono text-[10px] text-muted-foreground">
            Extension {r.extension} &middot; Slot #{r.virtualSlot}
          </p>
        </div>
      ),
    },
    {
      id: 'duration',
      header: 'Duration',
      sortable: true,
      accessor: (r) => r.durationSec,
      cell: (r) => (
        <span className="font-mono text-xs tabular-nums">{formatDuration(r.durationSec)}</span>
      ),
    },
    {
      id: 'outcome',
      header: 'Outcome',
      sortable: true,
      accessor: (r) => r.outcome,
      cell: (r) => (
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize',
            r.outcome === 'converted' && 'bg-success-surface text-success-foreground',
            r.outcome === 'interested' && 'bg-accent-surface text-accent-foreground',
            r.outcome === 'follow_up_required' && 'bg-warning-surface text-warning-foreground',
            (r.outcome === 'not_interested' || r.outcome === 'no_answer' || r.outcome === 'busy') &&
              'bg-surface-muted text-muted-foreground',
          )}
        >
          {r.outcome.replace(/_/g, ' ')}
        </span>
      ),
    },
    ...(permissions.canAccessRecordings
      ? [
          {
            id: 'recording',
            header: 'Vault',
            sortable: false,
            accessor: (r: CallRecord) => (r.hasRecording ? 'Available' : 'None'),
            cell: (r: CallRecord) =>
              r.hasRecording ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    void openCallDetails(r)
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-accent-surface px-2 py-1 text-[11px] font-semibold text-accent-foreground hover:brightness-95"
                >
                  <Volume2 className="h-3 w-3" /> Play
                </button>
              ) : (
                <span className="text-[11px] text-muted-foreground">&mdash;</span>
              ),
          },
        ]
      : []),
    {
      id: 'startedAt',
      header: 'Timestamp',
      sortable: true,
      accessor: (r) => r.startedAt,
      cell: (r) => (
        <span className="font-mono text-[11px] text-muted-foreground">
          {formatRelativeTime(r.startedAt)}
        </span>
      ),
    },
  ]

  return (
    <AnimatedPage className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            {permissions.canAccessRecordings ? 'Call Logs & Encrypted Vault' : 'Call History'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {visibleCalls.length} recorded session(s) across your authorized scope
          </p>
        </div>

        {!permissions.canAccessRecordings && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-warning/35 bg-warning-surface/65 px-3 py-2 text-xs text-warning-foreground">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>
              Call recordings are restricted by enterprise policy for Employee accounts.
            </span>
          </div>
        )}
      </div>

      <PremiumDataTable
        data={visibleCalls}
        columns={columns}
        searchPlaceholder="Search by call ID, customer, phone, or agent..."
        exportFilename="myconnect-call-history.csv"
        onRowClick={(row) => {
          void openCallDetails(row)
        }}
        rowActions={() => [
          {
            label: 'Redial Contact',
            icon: <Phone className="h-3.5 w-3.5 text-success" />,
            onClick: (r) =>
              startOutboundCall({
                phone: r.phone,
                customerName: r.customerName,
                leadId: r.leadId,
              }),
          },
          {
            label: 'Inspect Details',
            onClick: (r) => {
              void openCallDetails(r)
            },
          },
        ]}
        mobileCardRender={(row) => (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-primary">{row.callRef}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {formatDuration(row.durationSec)}
              </span>
            </div>
            <p className="text-sm font-semibold text-foreground">{row.customerName}</p>
            <p className="text-xs text-muted-foreground">
              {row.agentName} &middot; {row.outcome.replace(/_/g, ' ')}
            </p>
          </div>
        )}
      />

      <SlideDrawer
        open={Boolean(selectedCall)}
        onClose={() => {
          setSelectedCall(null)
          setIsPlaying(false)
        }}
        title={selectedCall ? `Call ${selectedCall.callRef}` : ''}
        subtitle={
          selectedCall ? `${selectedCall.customerName} · ${selectedCall.phone}` : ''
        }
      >
        {selectedCall && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border bg-surface-muted/40 p-3">
                <p className="text-muted-foreground">Agent</p>
                <p className="mt-1 font-semibold text-foreground">
                  {selectedCall.agentName} (#{selectedCall.extension})
                </p>
              </div>
              <div className="rounded-xl border bg-surface-muted/40 p-3">
                <p className="text-muted-foreground">Virtual Slot</p>
                <p className="mt-1 font-mono font-semibold text-foreground">
                  Slot #{selectedCall.virtualSlot} &middot; {formatDuration(selectedCall.durationSec)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border bg-surface-muted/35 p-3.5">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Disposition Notes
              </p>
              <p className="text-xs leading-relaxed text-foreground">
                {selectedCall.notes || 'No notes provided.'}
              </p>
            </div>

            {permissions.canAccessRecordings ? (
              selectedCall.hasRecording ? (
                <div className="space-y-3 rounded-2xl border bg-surface-muted/40 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        AES-256 Encrypted Audio Vault
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {selectedCall.recordingUrl}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground"
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {isPlaying ? 'Pause' : 'Play'}
                    </button>
                  </div>
                  <CallWaveform active={isPlaying} paused={!isPlaying} isDemoMode={isDemoMode} />
                  {playbackUrl && (
                    <audio
                      controls
                      src={playbackUrl}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      className="w-full"
                    />
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No audio recording captured for this call.
                </p>
              )
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-surface p-3.5 text-xs text-danger-foreground">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Recording Vault Access Denied</p>
                  <p className="mt-0.5 opacity-90">
                    Employees cannot access or stream call recordings. Enforced in UI &amp; Laravel
                    API authorization policies.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </SlideDrawer>
    </AnimatedPage>
  )
}
