import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  DEMO_ACCOUNTS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_BRANCHES,
  INITIAL_CALL_RECORDS,
  INITIAL_EMPLOYEES,
  INITIAL_FOLLOW_UPS,
  INITIAL_LEADS,
  INITIAL_NOTIFICATIONS,
  INITIAL_TEAMS,
  INITIAL_TELEPHONY_CONFIG,
  ROLE_PERMISSIONS_DEFAULT,
} from '@/services/mockDataset'
import { isBackendConfigured } from '@/services/api'
import { authService, type AuthUserPayload } from '@/services/auth.service'
import { branchService } from '@/services/branch.service'
import { teamService } from '@/services/team.service'
import { employeeService } from '@/services/employee.service'
import { leadService } from '@/services/lead.service'
import { callService } from '@/services/call.service'
import { followupService } from '@/services/followup.service'
import { notificationService } from '@/services/notification.service'
import { dashboardService } from '@/services/dashboard.service'
import { customerService } from '@/services/customer.service'
import { disconnectEcho, getEchoClient } from '@/services/websocket.service'
import { useAuraTheme } from '@/components/aura/ThemeProvider'
import type {
  ActiveCallSession,
  ActivityLog,
  AppNotification,
  Branch,
  CallOutcome,
  CallRecord,
  Employee,
  FollowUp,
  Lead,
  LeadStage,
  RolePermissionSet,
  RouteId,
  Team,
  TelephonyProviderConfig,
  UserAccount,
  UserRole,
} from '@/types/erp'

interface AppStoreState {
  currentUser: UserAccount | null
  authRestoring: boolean
  activeRoute: RouteId
  selectedBranchFilter: string | 'all'
  branches: Branch[]
  teams: Team[]
  employees: Employee[]
  leads: Lead[]
  calls: CallRecord[]
  followUps: FollowUp[]
  telephony: TelephonyProviderConfig
  notifications: AppNotification[]
  activityLogs: ActivityLog[]
  rolePermissions: Record<UserRole, RolePermissionSet>
  activeCall: ActiveCallSession | null
  incomingCall: {
    callId: string
    backendCallId?: string
    customerId?: string
    leadId?: string
    customerName: string
    company?: string
    phone: string
    branchId: string
    branchName?: string
    extension: string
    status?: string
    routingStrategy?: string
    agentName?: string
    isSimulated?: boolean
  } | null
  pendingDispositionCall: ActiveCallSession | null
  selectedLeadForDrawer: Lead | null
}

interface AppStoreContextValue extends AppStoreState {
  isDemoMode: boolean
  permissions: RolePermissionSet
  visibleBranches: Branch[]
  visibleTeams: Team[]
  visibleEmployees: Employee[]
  visibleLeads: Lead[]
  visibleCalls: CallRecord[]
  visibleFollowUps: FollowUp[]
  visibleNotifications: AppNotification[]
  visibleActivityLogs: ActivityLog[]
  setActiveRoute: (route: RouteId) => void
  setSelectedBranchFilter: (branchId: string | 'all') => void
  setSelectedLeadForDrawer: (lead: Lead | null) => void
  refreshWorkspaceData: () => Promise<void>
  login: (email: string, password: string, remember?: boolean) => Promise<{ ok: boolean; error?: string }>
  loginAsDemoRole: (role: UserRole) => Promise<void>
  logout: () => Promise<void>
  addLead: (lead: Omit<Lead, 'id' | 'lastContactedAt' | 'timeline'>) => Promise<void>
  importLeadsBulk: (leads: Omit<Lead, 'id' | 'lastContactedAt' | 'timeline'>[]) => void
  updateLeadStage: (leadId: string, stage: LeadStage) => Promise<void>
  assignLeadsBulk: (leadIds: string[], employeeId: string) => Promise<void>
  addLeadNote: (leadId: string, note: string) => Promise<void>
  startOutboundCall: (payload: {
    phone: string
    customerName?: string
    company?: string
    leadId?: string
    recordingConsentAcknowledged?: boolean
  }) => Promise<void>
  triggerSimulatedIncomingCall: () => Promise<void>
  answerIncomingCall: () => Promise<void>
  declineIncomingCall: () => Promise<void>
  dismissIncomingCall: () => void
  toggleMuteCall: () => void
  toggleHoldCall: () => Promise<void>
  transferCall: (targetExtension: string) => Promise<void>
  endActiveCall: () => Promise<void>
  updateDraftCallNotes: (notes: string) => void
  submitCallDisposition: (payload: {
    outcome: CallOutcome
    notes: string
    followUpAt?: string
  }) => Promise<void>
  discardDisposition: () => void
  toggleFollowUpComplete: (followUpId: string) => Promise<void>
  addFollowUp: (fu: Omit<FollowUp, 'id' | 'status'>) => Promise<void>
  addBranch: (branch: Omit<Branch, 'id' | 'activeAgents' | 'monthlyConverted' | 'coordinates'>) => Promise<void>
  addEmployee: (emp: Omit<Employee, 'id' | 'callsToday' | 'conversionsMonth' | 'avgHandleSec'> & { password?: string }) => Promise<void>
  addTeam: (team: Omit<Team, 'id' | 'currentConversions'>) => Promise<void>
  updatePresence: (status: 'online' | 'available' | 'busy' | 'away' | 'offline') => Promise<void>
  updateTelephonyConfig: (
    config: TelephonyProviderConfig,
    options?: {
      provider?: 'mock' | 'exotel' | 'plivo'
      accountReference?: string
      credentials?: Record<string, string>
      recordingRetentionDays?: number
    },
  ) => Promise<boolean> | boolean
  updateRolePermission: (
    role: UserRole,
    key: keyof Omit<RolePermissionSet, 'role' | 'label' | 'description'>,
    value: boolean,
  ) => boolean
  markNotificationRead: (id: string) => Promise<void>
  markAllNotificationsRead: () => Promise<void>
  resetDemoData: () => void
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null)

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const { hydratePreferences, setBackendSyncActive } = useAuraTheme()

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null)
  const [authRestoring, setAuthRestoring] = useState<boolean>(isBackendConfigured)
  const [activeRoute, setActiveRouteState] = useState<RouteId>('dashboard')
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string | 'all'>('all')
  const [branches, setBranches] = useState<Branch[]>(isBackendConfigured ? [] : INITIAL_BRANCHES)
  const [teams, setTeams] = useState<Team[]>(isBackendConfigured ? [] : INITIAL_TEAMS)
  const [employees, setEmployees] = useState<Employee[]>(isBackendConfigured ? [] : INITIAL_EMPLOYEES)
  const [leads, setLeads] = useState<Lead[]>(isBackendConfigured ? [] : INITIAL_LEADS)
  const [calls, setCalls] = useState<CallRecord[]>(isBackendConfigured ? [] : INITIAL_CALL_RECORDS)
  const [followUps, setFollowUps] = useState<FollowUp[]>(isBackendConfigured ? [] : INITIAL_FOLLOW_UPS)
  const [telephony, setTelephony] = useState<TelephonyProviderConfig>(() =>
    isBackendConfigured
      ? {
          ...INITIAL_TELEPHONY_CONFIG,
          provider: null,
          providerName: 'Unconfigured',
          serviceStatus: 'configuration_required',
          statusLabel: 'Configuration required',
          supportsMidCallControls: false,
          hasCredentials: false,
          isSimulated: false,
          latencyMs: null,
        }
      : INITIAL_TELEPHONY_CONFIG,
  )
  const [notifications, setNotifications] = useState<AppNotification[]>(
    isBackendConfigured ? [] : INITIAL_NOTIFICATIONS,
  )
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(
    isBackendConfigured ? [] : INITIAL_ACTIVITY_LOGS,
  )
  const [rolePermissions, setRolePermissions] =
    useState<Record<UserRole, RolePermissionSet>>(ROLE_PERMISSIONS_DEFAULT)

  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null)
  const [incomingCall, setIncomingCall] = useState<AppStoreState['incomingCall']>(null)
  const [pendingDispositionCall, setPendingDispositionCall] = useState<ActiveCallSession | null>(null)
  const [selectedLeadForDrawer, setSelectedLeadForDrawer] = useState<Lead | null>(null)

  const isDemoMode =
    !isBackendConfigured ||
    telephony.serviceStatus === 'simulation_mode' ||
    telephony.isSimulated === true

  const pendingDispositionRef = React.useRef(pendingDispositionCall)
  useEffect(() => {
    pendingDispositionRef.current = pendingDispositionCall
  }, [pendingDispositionCall])

  const activeCallRef = React.useRef(activeCall)
  useEffect(() => {
    activeCallRef.current = activeCall
  }, [activeCall])

  const applyAuthenticatedUser = useCallback(
    (user: AuthUserPayload) => {
      disconnectEcho()
      setCurrentUser(user)
      setSelectedBranchFilter(user.role === 'super_admin' ? 'all' : user.branchId)
      setBackendSyncActive(true)
      if (user.preferences) {
        hydratePreferences(user.preferences)
      }
    },
    [hydratePreferences, setBackendSyncActive],
  )

  const currentUserId = currentUser?.id
  const currentUserRole = currentUser?.role

  const refreshWorkspaceData = useCallback(async () => {
    if (!isBackendConfigured || !currentUserId) return

    const results = await Promise.allSettled([
      branchService.list(),
      currentUserRole !== 'employee' ? teamService.list() : Promise.resolve([]),
      currentUserRole !== 'employee' ? employeeService.list() : Promise.resolve([]),
      leadService.list(),
      callService.list(),
      followupService.list(),
      notificationService.list(),
      dashboardService.recentActivity(),
      callService.telephonySettings(),
      callService.live(),
    ])

    if (results[0].status === 'fulfilled') setBranches(results[0].value)
    if (results[1].status === 'fulfilled') setTeams(results[1].value)
    if (results[2].status === 'fulfilled') setEmployees(results[2].value)
    if (results[3].status === 'fulfilled') setLeads(results[3].value)
    if (results[4].status === 'fulfilled') setCalls(results[4].value)
    if (results[5].status === 'fulfilled') setFollowUps(results[5].value)
    if (results[6].status === 'fulfilled') setNotifications(results[6].value)
    if (results[7].status === 'fulfilled') setActivityLogs(results[7].value)
    if (results[8].status === 'fulfilled' && results[8].value) {
      const t = results[8].value as Partial<TelephonyProviderConfig>
      if (t.virtualSlots) {
        setTelephony((prev) => ({ ...prev, ...t }))
      }
    }
    if (results[9].status === 'fulfilled') {
      const live = results[9].value
      const myLiveCall = live.active_calls.find((c) => c.agentId === currentUserId)
      if (myLiveCall && !activeCallRef.current) {
        setActiveCall({
          callId: myLiveCall.callRef,
          backendCallId: myLiveCall.id,
          leadId: myLiveCall.leadId ?? undefined,
          customerName: myLiveCall.customerName,
          phone: myLiveCall.phone,
          direction: myLiveCall.direction,
          branchId: myLiveCall.branchId,
          extension: myLiveCall.extension,
          state: (myLiveCall.status as ActiveCallSession['state']) || 'agent_ringing',
          startedAtMs: myLiveCall.answeredAt ? Date.parse(myLiveCall.answeredAt) : undefined,
          elapsedSec: myLiveCall.durationSec || 0,
          muted: false,
          onHold: myLiveCall.status === 'on_hold',
          draftNotes: '',
        })
      }
      if (live.pending_disposition && !pendingDispositionRef.current) {
        const pd = live.pending_disposition
        setPendingDispositionCall({
          callId: pd.callRef,
          backendCallId: pd.id,
          leadId: pd.leadId ?? undefined,
          customerName: pd.customerName,
          phone: pd.phone,
          direction: pd.direction,
          branchId: pd.branchId,
          extension: pd.extension,
          state: 'disconnected',
          elapsedSec: pd.durationSec,
          muted: false,
          onHold: false,
          draftNotes: '',
        })
      }
    }
  }, [currentUserId, currentUserRole])

  // Restore Sanctum cookie session on initial page load (no localStorage auth tokens)
  useEffect(() => {
    if (!isBackendConfigured) return

    let cancelled = false
    authService
      .me()
      .then((user) => {
        if (!cancelled) {
          applyAuthenticatedUser(user)
        }
      })
      .catch(() => {
        // Not signed in
      })
      .finally(() => {
        if (!cancelled) setAuthRestoring(false)
      })

    return () => {
      cancelled = true
    }
  }, [applyAuthenticatedUser])

  // Hydrate workspace data when authenticated
  const currentUserBranchId = currentUser?.branchId

  useEffect(() => {
    if (!isBackendConfigured || !currentUserId) return
    const t = window.setTimeout(() => {
      void refreshWorkspaceData()
    }, 0)
    return () => window.clearTimeout(t)
  }, [currentUserId, refreshWorkspaceData])

  // Presence heartbeat every 45s (Redis TTL is 90s)
  useEffect(() => {
    if (!isBackendConfigured || !currentUserId) return
    void authService.heartbeatPresence().catch(() => {})
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void authService.heartbeatPresence().catch(() => {})
      }
    }, 45_000)
    return () => window.clearInterval(interval)
  }, [currentUserId])

  const refreshWorkspaceDataRef = React.useRef(refreshWorkspaceData)
  useEffect(() => {
    refreshWorkspaceDataRef.current = refreshWorkspaceData
  }, [refreshWorkspaceData])

  // Subscribe to Laravel Reverb private WebSocket channels (only after auth is verified)
  useEffect(() => {
    if (!isBackendConfigured || authRestoring || !currentUserId || !currentUserBranchId) return

    const echo = getEchoClient(currentUserId)
    if (!echo) return

    const userChannel = echo.private(`user.${currentUserId}`)
    userChannel
      .listen('.CallIncoming', (payload: {
        callId: string
        callRef: string
        leadId?: string
        customerName: string
        company?: string
        phone: string
        branchId: string
        extension: string
        isSimulated?: boolean
      }) => {
        setIncomingCall({
          callId: payload.callRef,
          backendCallId: payload.callId,
          leadId: payload.leadId,
          customerName: payload.customerName,
          company: payload.company,
          phone: payload.phone,
          branchId: payload.branchId,
          extension: payload.extension,
          status: 'ringing',
          isSimulated: payload.isSimulated ?? true,
        })
      })
      .listen('.IncomingCallReceived', (payload: {
        callId: string
        callRef: string
        customerId?: string
        leadId?: string
        customerName: string
        company?: string
        phone: string
        branchId: string
        branchName?: string
        extension: string
        status?: string
        routingStrategy?: string
        agentName?: string
        isSimulated?: boolean
      }) => {
        setIncomingCall({
          callId: payload.callRef,
          backendCallId: payload.callId,
          customerId: payload.customerId,
          leadId: payload.leadId,
          customerName: payload.customerName,
          company: payload.company,
          phone: payload.phone,
          branchId: payload.branchId,
          branchName: payload.branchName,
          extension: payload.extension,
          status: payload.status ?? 'routing',
          routingStrategy: payload.routingStrategy,
          agentName: payload.agentName,
          isSimulated: payload.isSimulated ?? false,
        })
      })
      .listen('.IncomingCallAssigned', (payload: {
        callId: string
        callRef: string
        customerId?: string
        leadId?: string
        customerName: string
        company?: string
        phone: string
        branchId: string
        branchName?: string
        extension: string
        status?: string
        routingStrategy?: string
        agentName?: string
        isSimulated?: boolean
      }) => {
        setIncomingCall({
          callId: payload.callRef,
          backendCallId: payload.callId,
          customerId: payload.customerId,
          leadId: payload.leadId,
          customerName: payload.customerName,
          company: payload.company,
          phone: payload.phone,
          branchId: payload.branchId,
          branchName: payload.branchName,
          extension: payload.extension,
          status: payload.status ?? 'routing',
          routingStrategy: payload.routingStrategy,
          agentName: payload.agentName,
          isSimulated: payload.isSimulated ?? false,
        })
      })
      .listen('.IncomingCallRinging', (payload: { callId: string; status?: string }) => {
        setIncomingCall((prev) =>
          prev && prev.backendCallId === String(payload.callId)
            ? { ...prev, status: payload.status ?? 'ringing' }
            : prev,
        )
      })
      .listen('.IncomingCallConnected', (payload: {
        callId: string
        callRef: string
        leadId?: string
        customerName: string
        company?: string
        phone: string
        branchId: string
        extension: string
        answeredAt?: string
        isSimulated?: boolean
      }) => {
        setIncomingCall(null)
        setActiveCall({
          callId: payload.callRef,
          backendCallId: payload.callId,
          leadId: payload.leadId,
          customerName: payload.customerName,
          company: payload.company,
          phone: payload.phone,
          direction: 'inbound',
          branchId: payload.branchId,
          extension: payload.extension,
          state: 'connected',
          startedAtMs: payload.answeredAt ? Date.parse(payload.answeredAt) : Date.now(),
          elapsedSec: 0,
          muted: false,
          onHold: false,
          draftNotes: '',
        })
      })
      .listen('.IncomingCallMissed', (payload: { callId: string; customerName?: string }) => {
        setIncomingCall((prev) =>
          prev && prev.backendCallId === String(payload.callId) ? null : prev,
        )
        setActiveCall((prev) =>
          prev && prev.backendCallId === String(payload.callId) ? null : prev,
        )
        toast.warning(`Missed incoming call from ${payload.customerName ?? 'caller'} — callback follow-up created`)
        void refreshWorkspaceDataRef.current()
      })
      .listen('.IncomingCallCompleted', (payload: {
        callId: string
        callRef: string
        leadId?: string
        customerName?: string
        company?: string
        phone?: string
        branchId?: string
        extension?: string
        durationSec?: number
        isSimulated?: boolean
      }) => {
        setIncomingCall((prev) =>
          prev && prev.backendCallId === String(payload.callId) ? null : prev,
        )
        setActiveCall((prev) => {
          const base: ActiveCallSession | null =
            prev && prev.backendCallId === String(payload.callId)
              ? prev
              : payload.phone
                ? {
                    callId: payload.callRef,
                    backendCallId: payload.callId,
                    leadId: payload.leadId,
                    customerName: payload.customerName ?? payload.phone,
                    company: payload.company,
                    phone: payload.phone,
                    direction: 'inbound',
                    branchId: payload.branchId ?? '',
                    extension: payload.extension ?? '000',
                    state: 'disconnected',
                    startedAtMs: undefined,
                    elapsedSec: payload.durationSec ?? 0,
                    muted: false,
                    onHold: false,
                    draftNotes: '',
                  }
                : null

          if (base) {
            setPendingDispositionCall((existing) =>
              existing?.backendCallId === base.backendCallId
                ? existing
                : { ...base, state: 'disconnected', elapsedSec: payload.durationSec ?? base.elapsedSec },
            )
          }

          return prev && prev.backendCallId === String(payload.callId) ? null : prev
        })
        void refreshWorkspaceDataRef.current()
      })
      .listen('.NotificationCreated', () => {
        void notificationService.list().then(setNotifications).catch(() => {})
      })
      .listen('.FollowUpReminder', (e: { title: string }) => {
        toast.info(`Follow-up reminder: ${e.title}`)
      })
      .listen('.CallRinging', (e: { callId: string; status?: string }) => {
        setActiveCall((prev) =>
          prev && prev.backendCallId === String(e.callId)
            ? { ...prev, state: (e.status as ActiveCallSession['state']) || 'agent_ringing' }
            : prev,
        )
      })
      .listen('.CallConnected', (e: { callId: string; answeredAt?: string }) => {
        setActiveCall((prev) =>
          prev && prev.backendCallId === String(e.callId)
            ? {
                ...prev,
                state: 'connected',
                startedAtMs: e.answeredAt ? Date.parse(e.answeredAt) : (prev.startedAtMs ?? Date.now()),
              }
            : prev,
        )
      })
      .listen('.CallEnded', (e: { callId: string; status?: string; durationSeconds?: number; dispositionPending?: boolean }) => {
        setActiveCall((prev) => {
          if (!prev || prev.backendCallId !== String(e.callId)) return prev
          if (e.dispositionPending !== false) {
            setPendingDispositionCall((existing) =>
              existing?.backendCallId === prev.backendCallId
                ? existing
                : {
                    ...prev,
                    state: 'disconnected',
                    elapsedSec: e.durationSeconds ?? prev.elapsedSec,
                  },
            )
          } else {
            toast.info(`Call ended (${(e.status || 'completed').replace(/_/g, ' ')})`)
          }
          return null
        })
        void refreshWorkspaceDataRef.current()
      })
      .listen('.CallFailed', (e: { callId: string; failureReason?: string }) => {
        setActiveCall((prev) =>
          prev && prev.backendCallId === String(e.callId) ? null : prev,
        )
        toast.error(e.failureReason || 'Call could not be connected.')
        void refreshWorkspaceDataRef.current()
      })

    const branchChannel = echo.private(`branch.${currentUserBranchId}`)
    branchChannel
      .listen('.LeadAssigned', () => {
        void leadService.list().then(setLeads).catch(() => {})
      })
      .listen('.LeadUpdated', () => {
        void leadService.list().then(setLeads).catch(() => {})
      })
      .listen('.DashboardMetricsUpdated', () => {
        void refreshWorkspaceDataRef.current()
      })
      .listen('.RecordingAvailable', (e: { recordingId: string; callId: string; status: string; durationSeconds: number }) => {
        setCalls((prev) =>
          prev.map((c) =>
            c.id === String(e.callId)
              ? {
                  ...c,
                  hasRecording: e.status === 'available',
                  recordingId: String(e.recordingId),
                  recordingStatus: e.status,
                  recordingDurationSec: e.durationSeconds,
                }
              : c,
          ),
        )
      })

    return () => {
      echo.leave(`user.${currentUserId}`)
      echo.leave(`branch.${currentUserBranchId}`)
    }
  }, [authRestoring, currentUserId, currentUserBranchId])

  // Rate-limited live call reconciliation fallback (every 5s while an active real call is in progress)
  useEffect(() => {
    if (!isBackendConfigured || !currentUserId || !activeCall?.backendCallId || isDemoMode) return

    const poll = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void callService
        .live()
        .then((live) => {
          const match = live.active_calls.find((c) => c.id === activeCall.backendCallId)
          if (match) {
            setActiveCall((prev) =>
              prev && prev.backendCallId === match.id
                ? {
                    ...prev,
                    state: (match.status as ActiveCallSession['state']) || prev.state,
                    startedAtMs: match.answeredAt ? Date.parse(match.answeredAt) : prev.startedAtMs,
                  }
                : prev,
            )
            return
          }
          // Call moved to terminal state on backend
          setActiveCall((prev) => {
            if (!prev || prev.backendCallId !== activeCall.backendCallId) return prev
            if (live.pending_disposition && live.pending_disposition.id === prev.backendCallId) {
              setPendingDispositionCall((existing) =>
                existing?.backendCallId === prev.backendCallId
                  ? existing
                  : {
                      ...prev,
                      state: 'disconnected',
                      elapsedSec: live.pending_disposition?.durationSec ?? prev.elapsedSec,
                    },
              )
            }
            return null
          })
          void refreshWorkspaceDataRef.current()
        })
        .catch(() => {})
    }, 5000)

    return () => window.clearInterval(poll)
  }, [currentUserId, activeCall?.backendCallId, isDemoMode])

  // Active call timer progression
  const activeCallId = activeCall?.callId
  const activeCallState = activeCall?.state

  useEffect(() => {
    if (!activeCallId || !activeCallState || !isDemoMode) return

    if (activeCallState === 'connecting') {
      const t = window.setTimeout(() => {
        setActiveCall((prev) =>
          prev && prev.callId === activeCallId ? { ...prev, state: 'ringing' } : prev,
        )
      }, 900)
      return () => window.clearTimeout(t)
    }

    if (activeCallState === 'ringing') {
      const t = window.setTimeout(async () => {
        setActiveCall((prev) => {
          if (!prev || prev.callId !== activeCallId) return prev
          if (isBackendConfigured && prev.backendCallId) {
            void callService.answer(prev.backendCallId).catch(() => {})
          }
          return { ...prev, state: 'connected', startedAtMs: Date.now() }
        })
      }, 1300)
      return () => window.clearTimeout(t)
    }

    if (activeCallState === 'connected' || activeCallState === 'on_hold') {
      const interval = window.setInterval(() => {
        setActiveCall((prev) =>
          prev && (prev.state === 'connected' || prev.state === 'on_hold')
            ? { ...prev, elapsedSec: prev.elapsedSec + 1 }
            : prev,
        )
      }, 1000)
      return () => window.clearInterval(interval)
    }
  }, [activeCallId, activeCallState])

  const permissions = useMemo<RolePermissionSet>(() => {
    if (!currentUser) return rolePermissions.employee
    const base = rolePermissions[currentUser.role]
    return {
      ...base,
      canAccessRecordings: currentUser.role === 'employee' ? false : base.canAccessRecordings,
      canConfigureTelephony: currentUser.role === 'super_admin',
    }
  }, [currentUser, rolePermissions])

  const setActiveRoute = useCallback(
    (route: RouteId) => {
      if (route === 'operations' && !permissions.canViewLiveOperations) {
        toast.error('Access restricted: Live Operations is reserved for administrators.')
        return
      }
      if (route === 'organization' && currentUser?.role === 'employee') {
        toast.error('Access restricted: Organization structure requires Team Lead or Admin role.')
        return
      }
      setActiveRouteState(route)
    },
    [permissions.canViewLiveOperations, currentUser?.role],
  )

  const effectiveBranchScope = useMemo(() => {
    if (!currentUser) return null
    if (currentUser.role === 'super_admin') {
      return selectedBranchFilter === 'all' ? null : selectedBranchFilter
    }
    return currentUser.branchId
  }, [currentUser, selectedBranchFilter])

  const visibleBranches = useMemo(
    () =>
      currentUser?.role === 'super_admin'
        ? branches
        : branches.filter((b) => b.id === currentUser?.branchId),
    [branches, currentUser],
  )

  const visibleTeams = useMemo(
    () => (effectiveBranchScope ? teams.filter((t) => t.branchId === effectiveBranchScope) : teams),
    [teams, effectiveBranchScope],
  )

  const visibleEmployees = useMemo(
    () =>
      effectiveBranchScope
        ? employees.filter((e) => e.branchId === effectiveBranchScope)
        : employees,
    [employees, effectiveBranchScope],
  )

  const visibleLeads = useMemo(() => {
    let scoped = effectiveBranchScope ? leads.filter((l) => l.branchId === effectiveBranchScope) : leads
    if (currentUser?.role === 'employee' && !isBackendConfigured) {
      scoped = scoped.filter((l) => l.assignedToId === currentUser.id || !l.assignedToId)
    }
    return scoped
  }, [leads, effectiveBranchScope, currentUser])

  const visibleCalls = useMemo(() => {
    let scoped = effectiveBranchScope ? calls.filter((c) => c.branchId === effectiveBranchScope) : calls
    if (currentUser?.role === 'employee' && !isBackendConfigured) {
      scoped = scoped.filter((c) => c.agentId === currentUser.id)
    }
    if (!permissions.canAccessRecordings) {
      return scoped.map((c) => ({
        ...c,
        hasRecording: false,
        recordingId: null,
        recordingUrl: undefined,
        recordingDurationSec: undefined,
      }))
    }
    return scoped
  }, [calls, effectiveBranchScope, currentUser, permissions.canAccessRecordings])

  const visibleFollowUps = useMemo(() => {
    let scoped = effectiveBranchScope
      ? followUps.filter((f) => f.branchId === effectiveBranchScope)
      : followUps
    if (currentUser?.role === 'employee' && !isBackendConfigured) {
      scoped = scoped.filter((f) => f.assignedToId === currentUser.id)
    }
    return scoped
  }, [followUps, effectiveBranchScope, currentUser])

  const visibleNotifications = useMemo(
    () =>
      effectiveBranchScope
        ? notifications.filter((n) => !n.branchId || n.branchId === effectiveBranchScope)
        : notifications,
    [notifications, effectiveBranchScope],
  )

  const visibleActivityLogs = useMemo(
    () =>
      effectiveBranchScope
        ? activityLogs.filter((a) => !a.branchId || a.branchId === effectiveBranchScope)
        : activityLogs,
    [activityLogs, effectiveBranchScope],
  )

  const login = useCallback(
    async (email: string, password: string, remember = true) => {
      if (isBackendConfigured) {
        try {
          const user = await authService.login(email, password, remember)
          applyAuthenticatedUser(user)
          setActiveRouteState('dashboard')
          return { ok: true }
        } catch (err: unknown) {
          const axiosErr = err as {
            response?: {
              status?: number
              data?: { message?: string; errors?: Record<string, string[]> }
            }
          }
          const status = axiosErr.response?.status
          const serverMsg = axiosErr.response?.data?.message
          const validationErr = Object.values(axiosErr.response?.data?.errors ?? {})[0]?.[0]

          if (validationErr) {
            return { ok: false, error: validationErr }
          }
          if (serverMsg) {
            return { ok: false, error: serverMsg }
          }
          if (status === 403) {
            return { ok: false, error: 'This account has been deactivated. Contact your administrator.' }
          }
          if (status === 429) {
            return { ok: false, error: 'Too many sign-in attempts. Please wait a moment and try again.' }
          }
          if (status && status >= 500) {
            return { ok: false, error: 'Authentication service is temporarily unavailable. Please try again.' }
          }
          if (!axiosErr.response) {
            return { ok: false, error: 'Unable to reach the authentication server. Check your connection.' }
          }
          return {
            ok: false,
            error: 'Invalid email or password.',
          }
        }
      }

      await new Promise((r) => setTimeout(r, 350))
      const normalized = email.trim().toLowerCase()
      const match = DEMO_ACCOUNTS.find((acc) => acc.email.toLowerCase() === normalized)
      if (!match || password.trim().length < 6) {
        return { ok: false, error: 'Invalid credentials.' }
      }
      const { passwordHint: _ignored, ...account } = match
      setCurrentUser(account)
      setSelectedBranchFilter(account.role === 'super_admin' ? 'all' : account.branchId)
      setActiveRouteState('dashboard')
      return { ok: true }
    },
    [applyAuthenticatedUser],
  )

  const loginAsDemoRole = useCallback(
    async (role: UserRole) => {
      const found = DEMO_ACCOUNTS.find((a) => a.role === role) ?? DEMO_ACCOUNTS[0]
      if (isBackendConfigured) {
        const res = await login(found.email, 'Demo@123', true)
        if (res.ok) {
          toast.success(`Signed in as ${found.name} (${ROLE_PERMISSIONS_DEFAULT[role].label})`)
        } else {
          toast.error(res.error || 'Demo login failed')
        }
        return
      }
      const { passwordHint: _ignored, ...account } = found
      setCurrentUser(account)
      setSelectedBranchFilter(account.role === 'super_admin' ? 'all' : account.branchId)
      setActiveRouteState('dashboard')
      toast.success(`Signed in as ${found.name} (${ROLE_PERMISSIONS_DEFAULT[role].label})`)
    },
    [login],
  )

  const logout = useCallback(async () => {
    disconnectEcho()
    if (isBackendConfigured) {
      await authService.logout().catch(() => {})
      setBackendSyncActive(false)
      setBranches([])
      setTeams([])
      setEmployees([])
      setLeads([])
      setCalls([])
      setFollowUps([])
      setNotifications([])
      setActivityLogs([])
    }
    setCurrentUser(null)
    setActiveCall(null)
    setIncomingCall(null)
    setPendingDispositionCall(null)
    setSelectedLeadForDrawer(null)
  }, [setBackendSyncActive])

  const addLead = useCallback(
    async (payload: Omit<Lead, 'id' | 'lastContactedAt' | 'timeline'>) => {
      if (isBackendConfigured) {
        const created = await leadService.create({
          name: payload.name,
          phone: payload.phone,
          email: payload.email,
          company: payload.company,
          priority: payload.priority,
          estimated_value: payload.value,
          branch_id: Number(payload.branchId) || undefined,
          assigned_user_id: Number(payload.assignedToId) || undefined,
        })
        setLeads((prev) => [created, ...prev])
        toast.success(`Lead added: ${created.name}`)
        return
      }

      const created: Lead = {
        ...payload,
        id: `ld-${Date.now()}`,
        lastContactedAt: new Date().toISOString(),
        timeline: [],
      }
      setLeads((prev) => [created, ...prev])
      toast.success(`Lead added: ${created.name}`)
    },
    [],
  )

  const importLeadsBulk = useCallback(
    (rows: Omit<Lead, 'id' | 'lastContactedAt' | 'timeline'>[]) => {
      const stamp = new Date().toISOString()
      const created: Lead[] = rows.map((r, i) => ({
        ...r,
        id: `ld-imp-${Date.now()}-${i}`,
        lastContactedAt: stamp,
        timeline: [],
      }))
      setLeads((prev) => [...created, ...prev])
      toast.success(`Imported ${created.length} leads into workspace`)
    },
    [],
  )

  const updateLeadStage = useCallback(
    async (leadId: string, stage: LeadStage) => {
      if (isBackendConfigured) {
        const updated = await leadService.updateStatus(leadId, stage)
        setLeads((prev) => prev.map((l) => (l.id === leadId ? updated : l)))
        if (selectedLeadForDrawer?.id === leadId) setSelectedLeadForDrawer(updated)
        return
      }
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage } : l)))
    },
    [selectedLeadForDrawer?.id],
  )

  const assignLeadsBulk = useCallback(
    async (leadIds: string[], employeeId: string) => {
      if (isBackendConfigured) {
        await leadService.bulkAssign(leadIds, employeeId)
        await refreshWorkspaceData()
        toast.success(`Assigned ${leadIds.length} lead(s)`)
        return
      }
      setLeads((prev) =>
        prev.map((l) => (leadIds.includes(l.id) ? { ...l, assignedToId: employeeId } : l)),
      )
      toast.success(`Assigned ${leadIds.length} lead(s)`)
    },
    [refreshWorkspaceData],
  )

  const addLeadNote = useCallback(
    async (leadId: string, note: string) => {
      if (!note.trim()) return
      if (isBackendConfigured) {
        const lead = leads.find((l) => l.id === leadId) as (Lead & { customerId?: string }) | undefined
        if (lead?.customerId) {
          await customerService.addNote(lead.customerId, note)
          await refreshWorkspaceData()
          toast.success('Customer note saved')
          return
        }
      }
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, notes: note } : l)))
      toast.success('Customer note saved')
    },
    [leads, refreshWorkspaceData],
  )

  const startOutboundCall = useCallback(
    async (payload: {
      phone: string
      customerName?: string
      company?: string
      leadId?: string
      recordingConsentAcknowledged?: boolean
    }) => {
      if (!currentUser) return
      if (activeCall) {
        toast.warning('A call is already in progress.')
        return
      }
      if (isBackendConfigured) {
        const created = await callService.initiate({
          to_number: payload.phone,
          lead_id: payload.leadId ? Number(payload.leadId) : undefined,
          recording_consent_acknowledged: payload.recordingConsentAcknowledged,
          recording_consent_reference: payload.recordingConsentAcknowledged
            ? `AGENT-CONSENT-${Date.now()}`
            : undefined,
        })
        setPendingDispositionCall(null)
        setActiveCall({
          callId: created.callRef,
          backendCallId: created.id,
          leadId: created.leadId ?? payload.leadId,
          customerName: payload.customerName || created.customerName || 'Outbound Contact',
          company: payload.company,
          phone: created.phone || payload.phone,
          direction: 'outbound',
          branchId: created.branchId,
          extension: created.extension,
          state: (created.status as ActiveCallSession['state']) || 'agent_ringing',
          elapsedSec: 0,
          muted: false,
          onHold: false,
          draftNotes: '',
        })
        return
      }

      setPendingDispositionCall(null)
      setActiveCall({
        callId: `MC-${Math.floor(8850 + Math.random() * 900)}`,
        leadId: payload.leadId,
        customerName: payload.customerName || 'External Contact',
        company: payload.company,
        phone: payload.phone,
        direction: 'outbound',
        branchId: currentUser.branchId,
        extension: currentUser.extension,
        state: 'connecting',
        elapsedSec: 0,
        muted: false,
        onHold: false,
        draftNotes: '',
      })
    },
    [currentUser],
  )

  const triggerSimulatedIncomingCall = useCallback(async () => {
    if (!currentUser || activeCall || incomingCall) return
    if (isBackendConfigured) {
      const created = await callService.simulateIncoming()
      setIncomingCall({
        callId: created.callRef,
        backendCallId: created.id,
        leadId: created.leadId ?? undefined,
        customerName: created.customerName,
        phone: created.phone,
        branchId: created.branchId,
        extension: created.extension,
      })
      return
    }
    const targetLead = leads[0]
    setIncomingCall({
      callId: `MC-${Math.floor(8900 + Math.random() * 900)}`,
      leadId: targetLead?.id,
      customerName: targetLead?.name ?? 'Inbound Enterprise Caller',
      company: targetLead?.company,
      phone: targetLead?.phone ?? '+91-98000-02001',
      branchId: currentUser.branchId,
      extension: currentUser.extension,
    })
  }, [currentUser, activeCall, incomingCall, leads])

  const answerIncomingCall = useCallback(async () => {
    if (!incomingCall) return
    if (isBackendConfigured && incomingCall.backendCallId) {
      await callService.answer(incomingCall.backendCallId).catch(() => {})
    }
    setPendingDispositionCall(null)
    setActiveCall({
      callId: incomingCall.callId,
      backendCallId: incomingCall.backendCallId,
      leadId: incomingCall.leadId,
      customerName: incomingCall.customerName,
      company: incomingCall.company,
      phone: incomingCall.phone,
      direction: 'inbound',
      branchId: incomingCall.branchId,
      extension: incomingCall.extension,
      state: 'connected',
      startedAtMs: Date.now(),
      elapsedSec: 0,
      muted: false,
      onHold: false,
      draftNotes: '',
    })
    setIncomingCall(null)
  }, [incomingCall])

  const declineIncomingCall = useCallback(async () => {
    if (!incomingCall) return
    if (isBackendConfigured && incomingCall.backendCallId) {
      await callService.reject(incomingCall.backendCallId).catch(() => {})
      void refreshWorkspaceData()
    }
    setIncomingCall(null)
    toast.info(`Missed call logged from ${incomingCall.customerName}`)
  }, [incomingCall, refreshWorkspaceData])

  const dismissIncomingCall = useCallback(() => {
    setIncomingCall(null)
  }, [])

  const toggleMuteCall = useCallback(() => {
    setActiveCall((prev) => (prev ? { ...prev, muted: !prev.muted } : prev))
  }, [])

  const toggleHoldCall = useCallback(async () => {
    if (!activeCall) return
    const nextHold = !activeCall.onHold
    if (isBackendConfigured && activeCall.backendCallId) {
      if (nextHold) {
        await callService.hold(activeCall.backendCallId).catch(() => {})
      } else {
        await callService.resume(activeCall.backendCallId).catch(() => {})
      }
    }
    setActiveCall((prev) =>
      prev ? { ...prev, onHold: nextHold, state: nextHold ? 'on_hold' : 'connected' } : prev,
    )
  }, [activeCall])

  const transferCall = useCallback(
    async (targetExtension: string) => {
      if (!activeCall) return
      if (isBackendConfigured && activeCall.backendCallId) {
        await callService.transfer(activeCall.backendCallId, targetExtension)
        void refreshWorkspaceData()
      }
      toast.success(`Call ${activeCall.callId} warm-transferred to Ext ${targetExtension}`)
      setActiveCall(null)
    },
    [activeCall, refreshWorkspaceData],
  )

  const endingCallRef = React.useRef<string | null>(null)

  const endActiveCall = useCallback(async () => {
    if (!activeCall) return
    const targetKey = activeCall.backendCallId || activeCall.callId
    if (endingCallRef.current === targetKey) return
    endingCallRef.current = targetKey

    try {
      if (isBackendConfigured && activeCall.backendCallId) {
        const res = await callService.end(activeCall.backendCallId)
        const isTerminal = ['completed', 'missed', 'busy', 'no_answer', 'failed', 'cancelled'].includes(
          res.status ?? '',
        )
        if (!isTerminal) {
          toast.info('Call is still active on your mobile. Hang up on your phone to finish.')
          return
        }
        setActiveCall(null)
        if (res.dispositionPending || res.status === 'completed') {
          setPendingDispositionCall((existing) =>
            existing?.backendCallId === res.id
              ? existing
              : {
                  ...activeCall,
                  state: 'disconnected',
                  elapsedSec: res.durationSec ?? activeCall.elapsedSec,
                },
          )
        }
        void refreshWorkspaceDataRef.current()
        return
      }
      setPendingDispositionCall({ ...activeCall, state: 'disconnected' })
      setActiveCall(null)
    } finally {
      endingCallRef.current = null
    }
  }, [activeCall])

  const updateDraftCallNotes = useCallback((notes: string) => {
    setActiveCall((prev) => (prev ? { ...prev, draftNotes: notes } : prev))
    setPendingDispositionCall((prev) => (prev ? { ...prev, draftNotes: notes } : prev))
  }, [])

  const submitCallDisposition = useCallback(
    async (payload: { outcome: CallOutcome; notes: string; followUpAt?: string }) => {
      if (!pendingDispositionCall) return
      if (isBackendConfigured && pendingDispositionCall.backendCallId) {
        await callService.submitDisposition(pendingDispositionCall.backendCallId, {
          outcome: payload.outcome,
          notes: payload.notes,
          follow_up_required: Boolean(payload.followUpAt) || payload.outcome === 'follow_up_required',
          follow_up_at: payload.followUpAt,
        })
        setPendingDispositionCall(null)
        await refreshWorkspaceData()
        return
      }
      setPendingDispositionCall(null)
    },
    [pendingDispositionCall, refreshWorkspaceData],
  )

  const discardDisposition = useCallback(() => {
    setPendingDispositionCall(null)
  }, [])

  const toggleFollowUpComplete = useCallback(
    async (followUpId: string) => {
      if (isBackendConfigured) {
        await followupService.complete(followUpId)
        await refreshWorkspaceData()
        toast.success('Follow-up completed')
        return
      }
      setFollowUps((prev) =>
        prev.map((f) =>
          f.id === followUpId ? { ...f, status: f.status === 'completed' ? 'pending' : 'completed' } : f,
        ),
      )
      toast.success('Follow-up status updated')
    },
    [refreshWorkspaceData],
  )

  const addFollowUp = useCallback(
    async (fu: Omit<FollowUp, 'id' | 'status'>) => {
      if (isBackendConfigured) {
        await followupService.create({
          lead_id: fu.leadId ? Number(fu.leadId) : undefined,
          title: `Callback: ${fu.customerName}`,
          notes: fu.note,
          priority: fu.priority,
          scheduled_at: fu.scheduledFor,
        })
        await refreshWorkspaceData()
        toast.success(`Follow-up scheduled for ${fu.customerName}`)
        return
      }
      setFollowUps((prev) => [{ ...fu, id: `fu-${Date.now()}`, status: 'pending' }, ...prev])
      toast.success(`Follow-up scheduled for ${fu.customerName}`)
    },
    [refreshWorkspaceData],
  )

  const addBranch = useCallback(
    async (payload: Omit<Branch, 'id' | 'activeAgents' | 'monthlyConverted' | 'coordinates'>) => {
      if (isBackendConfigured) {
        await branchService.create({
          name: payload.name,
          code: payload.code,
          location: payload.city,
        })
        await refreshWorkspaceData()
        toast.success(`Branch ${payload.name} created`)
        return
      }
      setBranches((prev) => [
        ...prev,
        {
          ...payload,
          id: `br-${Date.now()}`,
          activeAgents: 5,
          monthlyConverted: 0,
          coordinates: { angleDeg: 45, distanceRatio: 1 },
        },
      ])
    },
    [refreshWorkspaceData],
  )

  const addEmployee = useCallback(
    async (payload: Omit<Employee, 'id' | 'callsToday' | 'conversionsMonth' | 'avgHandleSec'> & { password?: string }) => {
      if (isBackendConfigured) {
        await employeeService.create({
          name: payload.name,
          email: payload.email,
          password: payload.password || 'AgentPass#2026',
          role: payload.role,
          branch_id: Number(payload.branchId),
          team_id: payload.teamId ? Number(payload.teamId) : undefined,
          extension_number: payload.extension,
        })
        await refreshWorkspaceData()
        toast.success(`${payload.name} created with unique extension`)
        return
      }
      setEmployees((prev) => [
        ...prev,
        { ...payload, id: `emp-${Date.now()}`, callsToday: 0, conversionsMonth: 0, avgHandleSec: 185 },
      ])
    },
    [refreshWorkspaceData],
  )

  const addTeam = useCallback(
    async (payload: Omit<Team, 'id' | 'currentConversions'>) => {
      if (isBackendConfigured) {
        await teamService.create({
          branch_id: Number(payload.branchId),
          leader_id: payload.leaderId ? Number(payload.leaderId) : undefined,
          name: payload.name,
          description: payload.focusArea,
          target: payload.targetConversions,
        })
        await refreshWorkspaceData()
        toast.success(`Team ${payload.name} created`)
        return
      }
      setTeams((prev) => [...prev, { ...payload, id: `tm-${Date.now()}`, currentConversions: 0 }])
    },
    [refreshWorkspaceData],
  )

  const updatePresence = useCallback(
    async (status: 'online' | 'available' | 'busy' | 'away' | 'offline') => {
      if (!currentUser) return
      const normalized = status === 'available' ? 'online' : status
      if (isBackendConfigured) {
        await authService.updatePresence(status)
      }
      setCurrentUser((prev) => (prev ? { ...prev, status: normalized === 'busy' ? 'on_call' : normalized } : prev))
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === currentUser.id
            ? { ...emp, status: normalized === 'busy' ? 'on_call' : normalized }
            : emp,
        ),
      )
      toast.success(`Availability updated to ${status === 'online' ? 'Available' : status}`)
    },
    [currentUser],
  )

  const updateTelephonyConfig = useCallback(
    async (
      config: TelephonyProviderConfig,
      options?: {
        provider?: 'mock' | 'exotel' | 'plivo'
        accountReference?: string
        credentials?: Record<string, string>
        recordingRetentionDays?: number
      },
    ) => {
      if (currentUser?.role !== 'super_admin') {
        toast.error('Forbidden: Only Super Admin can configure the central telephony provider.')
        return false
      }
      const enforced: TelephonyProviderConfig = {
        ...config,
        virtualSlots: [config.virtualSlots[0], config.virtualSlots[1]],
        lastSyncedAt: new Date().toISOString(),
      }
      setTelephony(enforced)

      if (isBackendConfigured) {
        try {
          const updated = (await callService.updateTelephonySettings({
            provider: options?.provider ?? config.provider ?? 'mock',
            account_reference: options?.accountReference,
            incoming_number: enforced.virtualSlots[0].didNumber,
            outgoing_number: enforced.virtualSlots[1].didNumber,
            recording_retention_days: options?.recordingRetentionDays,
            credentials: options?.credentials,
          })) as Partial<TelephonyProviderConfig>
          setTelephony((prev) => ({ ...prev, ...updated }))
          toast.success('Central telephony settings saved')
          return true
        } catch {
          return false
        }
      } else {
        toast.success('Central telephony settings saved')
        return true
      }
    },
    [currentUser?.role],
  )

  const updateRolePermission = useCallback(
    (
      role: UserRole,
      key: keyof Omit<RolePermissionSet, 'role' | 'label' | 'description'>,
      value: boolean,
    ) => {
      if (currentUser?.role !== 'super_admin') {
        toast.error('Only Super Admin can modify role permissions.')
        return false
      }
      if (role === 'employee' && key === 'canAccessRecordings') {
        toast.error('Security Policy: Employees can never receive recording access.')
        return false
      }
      setRolePermissions((prev) => ({ ...prev, [role]: { ...prev[role], [key]: value } }))
      toast.success('Permission matrix updated')
      return true
    },
    [currentUser?.role],
  )

  const markNotificationRead = useCallback(async (id: string) => {
    if (isBackendConfigured) {
      await notificationService.markRead(id).catch(() => {})
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
  }, [])

  const markAllNotificationsRead = useCallback(async () => {
    if (isBackendConfigured) {
      await notificationService.markAllRead().catch(() => {})
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }, [])

  const resetDemoData = useCallback(() => {
    if (isBackendConfigured) {
      void refreshWorkspaceData()
      toast.success('Synchronized latest data from MySQL')
      return
    }
    setBranches(INITIAL_BRANCHES)
    setTeams(INITIAL_TEAMS)
    setEmployees(INITIAL_EMPLOYEES)
    setLeads(INITIAL_LEADS)
    setCalls(INITIAL_CALL_RECORDS)
    setFollowUps(INITIAL_FOLLOW_UPS)
    setTelephony(INITIAL_TELEPHONY_CONFIG)
    setNotifications(INITIAL_NOTIFICATIONS)
    setActivityLogs(INITIAL_ACTIVITY_LOGS)
    toast.success('Demo dataset reset')
  }, [refreshWorkspaceData])

  const value = useMemo<AppStoreContextValue>(
    () => ({
      currentUser,
      authRestoring,
      activeRoute,
      selectedBranchFilter,
      branches,
      teams,
      employees,
      leads,
      calls,
      followUps,
      telephony,
      notifications,
      activityLogs,
      rolePermissions,
      activeCall,
      incomingCall,
      pendingDispositionCall,
      selectedLeadForDrawer,
      isDemoMode,
      permissions,
      visibleBranches,
      visibleTeams,
      visibleEmployees,
      visibleLeads,
      visibleCalls,
      visibleFollowUps,
      visibleNotifications,
      visibleActivityLogs,
      setActiveRoute,
      setSelectedBranchFilter,
      setSelectedLeadForDrawer,
      refreshWorkspaceData,
      login,
      loginAsDemoRole,
      logout,
      addLead,
      importLeadsBulk,
      updateLeadStage,
      assignLeadsBulk,
      addLeadNote,
      startOutboundCall,
      triggerSimulatedIncomingCall,
      answerIncomingCall,
      declineIncomingCall,
      dismissIncomingCall,
      toggleMuteCall,
      toggleHoldCall,
      transferCall,
      endActiveCall,
      updateDraftCallNotes,
      submitCallDisposition,
      discardDisposition,
      toggleFollowUpComplete,
      addFollowUp,
      addBranch,
      addEmployee,
      addTeam,
      updatePresence,
      updateTelephonyConfig,
      updateRolePermission,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
    }),
    [
      currentUser,
      authRestoring,
      activeRoute,
      selectedBranchFilter,
      branches,
      teams,
      employees,
      leads,
      calls,
      followUps,
      telephony,
      notifications,
      activityLogs,
      rolePermissions,
      activeCall,
      incomingCall,
      pendingDispositionCall,
      selectedLeadForDrawer,
      isDemoMode,
      permissions,
      visibleBranches,
      visibleTeams,
      visibleEmployees,
      visibleLeads,
      visibleCalls,
      visibleFollowUps,
      visibleNotifications,
      visibleActivityLogs,
      setActiveRoute,
      refreshWorkspaceData,
      login,
      loginAsDemoRole,
      logout,
      addLead,
      importLeadsBulk,
      updateLeadStage,
      assignLeadsBulk,
      addLeadNote,
      startOutboundCall,
      triggerSimulatedIncomingCall,
      answerIncomingCall,
      declineIncomingCall,
      dismissIncomingCall,
      toggleMuteCall,
      toggleHoldCall,
      transferCall,
      endActiveCall,
      updateDraftCallNotes,
      submitCallDisposition,
      discardDisposition,
      toggleFollowUpComplete,
      addFollowUp,
      addBranch,
      addEmployee,
      addTeam,
      updatePresence,
      updateTelephonyConfig,
      updateRolePermission,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
    ],
  )

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext)
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider')
  return ctx
}
