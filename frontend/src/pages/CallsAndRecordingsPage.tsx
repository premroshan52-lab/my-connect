import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  Pause,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  Play,
  Search,
  ShieldAlert,
  Trash2,
  Volume2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAppStore } from '@/contexts/AppStoreContext'
import { isBackendConfigured } from '@/services/api'
import { callService } from '@/services/call.service'
import { recordingService } from '@/services/recording.service'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { PremiumDataTable, type DataTableColumn } from '@/components/ui/PremiumDataTable'
import { SlideDrawer } from '@/components/ui/SlideDrawer'
import { EmptyState } from '@/components/aura/EmptyState'
import { cn, formatDuration, formatRelativeTime } from '@/lib/utils'
import type { CallRecord } from '@/types/erp'

export function CallsAndRecordingsPage() {
  const { visibleCalls, selectedBranchFilter, permissions, startOutboundCall } =
    useAppStore()
  const [selectedCall, setSelectedCall] = useState<CallRecord | null>(null)
  const [playerStatus, setPlayerStatus] = useState<
    'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'ended' | 'error'
  >('idle')
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null)
  const [recordingError, setRecordingError] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [playbackRate, setPlaybackRate] = useState(1)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const cleanupAudio = useCallback(() => {
    const el = audioRef.current
    if (el) {
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
    setPlayerStatus('idle')
    setPlaybackUrl(null)
    setCurrentTime(0)
  }, [])

  useEffect(() => () => cleanupAudio(), [cleanupAudio])

  const [serverCalls, setServerCalls] = useState<CallRecord[]>([])
  const [serverLoading, setServerLoading] = useState<boolean>(isBackendConfigured)
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [totalCalls, setTotalCalls] = useState(0)
  const [search, setSearch] = useState('')
  const [directionFilter, setDirectionFilter] = useState<'' | 'inbound' | 'outbound'>('')
  const [statusFilter, setStatusFilter] = useState('')
  const [outcomeFilter, setOutcomeFilter] = useState('')
  const [sortBy, setSortBy] = useState<'started_at' | 'duration_seconds' | 'status'>('started_at')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const fetchCallHistory = useCallback(async () => {
    if (!isBackendConfigured) return
    setServerLoading(true)
    try {
      const res = await callService.listPaginated({
        page,
        per_page: 25,
        branch_id: selectedBranchFilter,
        direction: directionFilter,
        status: statusFilter,
        outcome: outcomeFilter,
        search,
        sort_by: sortBy,
        sort_dir: sortDir,
      })
      setServerCalls(res.items)
      setLastPage(res.meta.last_page)
      setTotalCalls(res.meta.total)
    } catch {
      // Handled by apiClient interceptor
    } finally {
      setServerLoading(false)
    }
  }, [
    page,
    selectedBranchFilter,
    directionFilter,
    statusFilter,
    outcomeFilter,
    search,
    sortBy,
    sortDir,
  ])

  useEffect(() => {
    if (!isBackendConfigured) return
    const t = window.setTimeout(() => {
      void fetchCallHistory()
    }, 180)
    return () => window.clearTimeout(t)
  }, [fetchCallHistory])

  const displayedCalls = isBackendConfigured ? serverCalls : visibleCalls

  const openCallDetails = async (call: CallRecord) => {
    cleanupAudio()
    setSelectedCall(call)
    setRecordingError(null)
    setDownloadError(null)
    setAudioDuration(call.recordingDurationSec ?? call.durationSec ?? 0)
    if (isBackendConfigured && permissions.canAccessRecordings && call.recordingId && call.hasRecording) {
      setPlayerStatus('loading')
      try {
        const url = await recordingService.getPlaybackUrl(call.recordingId)
        setPlaybackUrl(url)
        setPlayerStatus('paused')
      } catch {
        setRecordingError('Unable to load signed audio stream.')
        setPlayerStatus('error')
      }
    }
  }

  const handleTogglePlay = async () => {
    const el = audioRef.current
    if (!el) return
    if (el.paused) {
      try {
        setRecordingError(null)
        await el.play()
      } catch {
        setRecordingError('Audio playback failed. Click Retry to refresh stream.')
        setPlayerStatus('error')
      }
    } else {
      el.pause()
    }
  }

  const handleDownloadRecording = async (recordingId: string) => {
    setDownloading(true)
    setDownloadError(null)
    try {
      await recordingService.downloadFile(recordingId, `recording-${recordingId}.mp3`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to download recording.'
      setDownloadError(msg)
      toast.error(msg)
    } finally {
      setDownloading(false)
    }
  }

  const handleDeleteRecording = async (call: CallRecord) => {
    if (!call.recordingId) return
    try {
      await recordingService.deleteRecording(call.recordingId)
      toast.success('Recording deleted')
      cleanupAudio()
      setSelectedCall((prev) =>
        prev ? { ...prev, hasRecording: false, recordingStatus: 'deleted' } : null,
      )
      void fetchCallHistory()
    } catch {
      toast.error('Unable to delete recording.')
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
      header: 'Employee & Branch',
      sortable: true,
      accessor: (r) => r.agentName,
      cell: (r) => (
        <div>
          <p className="text-xs font-medium text-foreground">{r.agentName}</p>
          <p className="font-mono text-[10px] text-muted-foreground">
            Extension {r.extension}
            {r.branchName ? ` · ${r.branchName}` : ''}
          </p>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (r) => r.status ?? 'completed',
      cell: (r) => {
        const st = r.status ?? 'completed'
        return (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-[11px] font-medium capitalize',
              st === 'connected' || st === 'completed'
                ? 'bg-success-surface text-success-foreground'
                : st === 'failed' || st === 'busy' || st === 'no_answer'
                  ? 'bg-danger-surface/60 text-danger-foreground'
                  : 'bg-accent-surface text-accent-foreground',
            )}
          >
            {st.replace(/_/g, ' ')}
          </span>
        )
      },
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
      accessor: (r) => r.outcome ?? 'pending',
      cell: (r) => (
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize',
            r.outcome === 'converted' && 'bg-success-surface text-success-foreground',
            r.outcome === 'interested' && 'bg-accent-surface text-accent-foreground',
            r.outcome === 'follow_up_required' && 'bg-warning-surface text-warning-foreground',
            (!r.outcome ||
              r.outcome === 'not_interested' ||
              r.outcome === 'no_answer' ||
              r.outcome === 'busy' ||
              r.outcome === 'wrong_number') &&
              'bg-surface-muted text-muted-foreground',
          )}
        >
          {r.outcome ? r.outcome.replace(/_/g, ' ') : 'Pending outcome'}
        </span>
      ),
    },
    ...(permissions.canAccessRecordings
      ? [
          {
            id: 'recording',
            header: 'Recording',
            sortable: false,
            accessor: (r: CallRecord) => r.recordingStatus ?? (r.hasRecording ? 'available' : 'unavailable'),
            cell: (r: CallRecord) => {
              const recState = r.recordingStatus ?? (r.hasRecording ? 'available' : 'unavailable')
              if (r.hasRecording) {
                return (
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
                )
              }
              if (recState === 'processing' || recState === 'pending') {
                return (
                  <span className="rounded-full bg-warning-surface px-2 py-0.5 text-[10px] font-medium text-warning-foreground capitalize">
                    {recState}
                  </span>
                )
              }
              return (
                <span className="text-[11px] text-muted-foreground capitalize">
                  {recState === 'unavailable' ? 'Not recorded' : recState}
                </span>
              )
            },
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
            {isBackendConfigured ? totalCalls : displayedCalls.length} call record(s) across your
            authorized scope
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

      {isBackendConfigured && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-surface p-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1)
                setSearch(e.target.value)
              }}
              placeholder="Search call ID, customer, phone, employee, or extension..."
              className="h-9 w-full rounded-xl border bg-surface-muted/40 pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter direction"
            value={directionFilter}
            onChange={(e) => {
              setPage(1)
              setDirectionFilter(e.target.value as '' | 'inbound' | 'outbound')
            }}
            className="h-9 rounded-xl border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="">All directions</option>
            <option value="outbound">Outgoing</option>
            <option value="inbound">Incoming</option>
          </select>
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1)
              setStatusFilter(e.target.value)
            }}
            className="h-9 rounded-xl border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="connected">Connected</option>
            <option value="agent_ringing">Agent ringing</option>
            <option value="busy">Busy</option>
            <option value="no_answer">No answer</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            aria-label="Filter outcome"
            value={outcomeFilter}
            onChange={(e) => {
              setPage(1)
              setOutcomeFilter(e.target.value)
            }}
            className="h-9 rounded-xl border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="">All outcomes</option>
            <option value="pending">Pending outcome</option>
            <option value="interested">Interested</option>
            <option value="follow_up_required">Follow-up required</option>
            <option value="converted">Converted</option>
            <option value="not_interested">Not interested</option>
            <option value="no_answer">No answer</option>
            <option value="busy">Busy</option>
            <option value="wrong_number">Wrong number</option>
          </select>
          <select
            aria-label="Sort calls"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(':') as [
                'started_at' | 'duration_seconds' | 'status',
                'asc' | 'desc',
              ]
              setSortBy(col)
              setSortDir(dir)
            }}
            className="h-9 rounded-xl border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="started_at:desc">Newest first</option>
            <option value="started_at:asc">Oldest first</option>
            <option value="duration_seconds:desc">Longest duration</option>
            <option value="status:asc">Status (A-Z)</option>
          </select>
        </div>
      )}

      {!serverLoading && displayedCalls.length === 0 ? (
        <EmptyState
          title="No calls recorded yet"
          description="Call records, status updates, and outcomes will appear here automatically."
        />
      ) : (
        <>
          <PremiumDataTable
            data={displayedCalls}
            columns={columns}
            searchPlaceholder="Filter visible rows..."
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
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {formatDuration(row.durationSec)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-foreground">{row.customerName}</p>
                <p className="text-xs text-muted-foreground">
                  {row.agentName} &middot;{' '}
                  {row.outcome ? row.outcome.replace(/_/g, ' ') : 'Pending outcome'}
                </p>
              </div>
            )}
          />

          {isBackendConfigured && lastPage > 1 && (
            <div className="flex items-center justify-between rounded-2xl border bg-surface px-4 py-2.5 text-xs">
              <span className="text-muted-foreground tabular-nums">
                Page {page} of {lastPage} ({totalCalls} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || serverLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-medium hover:bg-surface-muted disabled:opacity-45"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </button>
                <button
                  type="button"
                  disabled={page >= lastPage || serverLoading}
                  onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-medium hover:bg-surface-muted disabled:opacity-45"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <SlideDrawer
        open={Boolean(selectedCall)}
        onClose={() => {
          cleanupAudio()
          setSelectedCall(null)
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
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-foreground">
                          Call Recording
                        </p>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted-foreground capitalize">
                          {playerStatus === 'ended' ? 'Completed' : playerStatus}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {formatDuration(Math.floor(currentTime))} /{' '}
                        {formatDuration(Math.floor(audioDuration || selectedCall.recordingDurationSec || selectedCall.durationSec))}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!playbackUrl || playerStatus === 'loading'}
                        onClick={() => void handleTogglePlay()}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                      >
                        {playerStatus === 'playing' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        {playerStatus === 'playing' ? 'Pause' : playerStatus === 'ended' ? 'Replay' : 'Play'}
                      </button>
                      {selectedCall.recordingId && (
                        <>
                          <button
                            type="button"
                            disabled={downloading}
                            onClick={() => void handleDownloadRecording(selectedCall.recordingId!)}
                            aria-label="Download recording"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteRecording(selectedCall)}
                            aria-label="Delete recording"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border bg-surface text-danger hover:bg-danger-surface"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {playerStatus === 'loading' && (
                    <p className="text-xs text-muted-foreground">Loading secure audio stream...</p>
                  )}
                  {playerStatus === 'buffering' && (
                    <p className="text-xs text-muted-foreground">Buffering audio...</p>
                  )}
                  {recordingError && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-surface/50 px-3 py-2 text-xs text-danger-foreground">
                      <span>{recordingError}</span>
                      <button
                        type="button"
                        onClick={() => void openCallDetails(selectedCall)}
                        className="font-semibold underline"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                  {downloadError && (
                    <p className="text-xs text-danger">{downloadError}</p>
                  )}

                  {playbackUrl && (
                    <div className="space-y-2.5">
                      <audio
                        ref={audioRef}
                        src={playbackUrl}
                        preload="metadata"
                        onPlay={() => setPlayerStatus('playing')}
                        onPause={() =>
                          setPlayerStatus((prev) => (prev === 'ended' ? 'ended' : 'paused'))
                        }
                        onWaiting={() => setPlayerStatus('buffering')}
                        onCanPlay={() =>
                          setPlayerStatus((prev) => (prev === 'buffering' ? 'playing' : prev))
                        }
                        onEnded={() => setPlayerStatus('ended')}
                        onError={() => {
                          setRecordingError('Unable to stream audio recording. Please retry.')
                          setPlayerStatus('error')
                        }}
                        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                        onLoadedMetadata={(e) => {
                          if (Number.isFinite(e.currentTarget.duration)) {
                            setAudioDuration(e.currentTarget.duration)
                          }
                          e.currentTarget.volume = volume
                          e.currentTarget.playbackRate = playbackRate
                        }}
                      />
                      <input
                        type="range"
                        aria-label="Seek recording"
                        min={0}
                        max={audioDuration || 1}
                        step={0.5}
                        value={Math.min(currentTime, audioDuration || 1)}
                        onChange={(e) => {
                          const next = Number(e.target.value)
                          setCurrentTime(next)
                          if (audioRef.current) audioRef.current.currentTime = next
                        }}
                        className="w-full accent-primary"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <label className="flex items-center gap-1.5">
                          <span>Volume</span>
                          <input
                            type="range"
                            aria-label="Recording volume"
                            min={0}
                            max={1}
                            step={0.05}
                            value={volume}
                            onChange={(e) => {
                              const v = Number(e.target.value)
                              setVolume(v)
                              if (audioRef.current) audioRef.current.volume = v
                            }}
                            className="w-20 accent-primary"
                          />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span>Speed</span>
                          <select
                            aria-label="Playback speed"
                            value={playbackRate}
                            onChange={(e) => {
                              const r = Number(e.target.value)
                              setPlaybackRate(r)
                              if (audioRef.current) audioRef.current.playbackRate = r
                            }}
                            className="h-7 rounded-lg border bg-surface px-1.5 text-[11px] text-foreground"
                          >
                            <option value={0.5}>0.5x</option>
                            <option value={0.75}>0.75x</option>
                            <option value={1}>1x</option>
                            <option value={1.25}>1.25x</option>
                            <option value={1.5}>1.5x</option>
                            <option value={2}>2x</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {selectedCall.recordingStatus === 'processing'
                    ? 'Recording is being processed and will appear shortly.'
                    : selectedCall.recordingStatus === 'pending'
                      ? 'Recording is pending from provider.'
                      : selectedCall.recordingStatus === 'failed'
                        ? 'Recording processing failed for this call.'
                        : selectedCall.recordingStatus === 'expired'
                          ? 'Recording has expired per retention policy.'
                          : selectedCall.recordingStatus === 'deleted'
                            ? 'Recording has been deleted.'
                            : 'No audio recording captured for this call.'}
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
