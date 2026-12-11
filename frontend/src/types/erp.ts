export type UserRole = 'super_admin' | 'branch_admin' | 'team_leader' | 'employee'

export type ThemeId = 'aura-light' | 'aura-midnight' | 'aura-zen'
export type AccentId = 'iris' | 'mint' | 'amber' | 'sage'
export type DensityMode = 'comfortable' | 'compact'
export type AnimationIntensity = 'full' | 'subtle' | 'minimal'

export type ConnectionState = 'connected' | 'active_call' | 'waiting' | 'disconnected'

export type LeadStage =
  | 'new'
  | 'assigned'
  | 'contacted'
  | 'interested'
  | 'follow_up'
  | 'negotiation'
  | 'converted'
  | 'lost'

export type CallOutcome =
  | 'interested'
  | 'not_interested'
  | 'follow_up_required'
  | 'callback_requested'
  | 'converted'
  | 'no_answer'
  | 'busy'
  | 'wrong_number'
  | 'do_not_call'
  | 'customer_support'
  | 'complaint'
  | 'resolved'
  | 'other'

export type SoftphoneState =
  | 'idle'
  | 'initiated'
  | 'queued'
  | 'routing'
  | 'connecting'
  | 'agent_ringing'
  | 'agent_answered'
  | 'customer_ringing'
  | 'ringing'
  | 'connected'
  | 'on_hold'
  | 'disconnected'

export type RouteId =
  | 'dashboard'
  | 'operations'
  | 'crm'
  | 'calls'
  | 'followups'
  | 'organization'
  | 'analytics'
  | 'settings'

export interface UserAccount {
  id: string
  organizationId?: string
  organization?: {
    id: string
    name: string
    currency: string
    timezone: string
  } | null
  name: string
  email: string
  role: UserRole
  branchId: string
  teamId?: string
  extension: string
  avatarColor: string
  title: string
  status: 'online' | 'on_call' | 'away' | 'offline'
}

export interface Branch {
  id: string
  name: string
  code: string
  city: string
  region: string
  managerName: string
  activeAgents: number
  totalAgents: number
  connectionState: ConnectionState
  virtualNumberSlot: 1 | 2
  monthlyTarget: number
  monthlyConverted: number
  avgResponseSec: number
  coordinates: { angleDeg: number; distanceRatio: number }
}

export interface Team {
  id: string
  name: string
  branchId: string
  leaderId: string
  focusArea: string
  memberCount: number
  targetConversions: number
  currentConversions: number
}

export interface Employee {
  id: string
  name: string
  email: string
  role: UserRole
  branchId: string
  teamId: string
  extension: string
  status: 'online' | 'on_call' | 'away' | 'offline'
  callsToday: number
  conversionsMonth: number
  avgHandleSec: number
  currentCallCustomer?: string
}

export interface LeadTimelineEvent {
  id: string
  type: 'call' | 'stage_change' | 'note' | 'follow_up' | 'import' | 'assignment'
  title: string
  description: string
  actorName: string
  timestamp: string
  outcome?: CallOutcome
  durationSec?: number
}

export interface Lead {
  id: string
  name: string
  company: string
  phone: string
  email: string
  branchId: string
  assignedToId: string
  stage: LeadStage
  source: 'Inbound PBX' | 'Web Form' | 'CSV Import' | 'Referral' | 'Partner API'
  value: number
  priority: 'high' | 'medium' | 'low'
  lastContactedAt: string
  nextFollowUpAt?: string
  notes: string
  tags: string[]
  timeline: LeadTimelineEvent[]
}

export interface CallRecord {
  id: string
  callRef: string
  leadId?: string
  customerName: string
  phone: string
  direction: 'inbound' | 'outbound'
  status?: string
  branchId: string
  branchName?: string
  agentId: string
  agentName: string
  extension: string
  virtualSlot: 1 | 2
  durationSec: number
  outcome: CallOutcome | null
  dispositionPending?: boolean
  dispositionStatus?: 'completed' | 'pending' | 'not_required'
  startedAt: string
  answeredAt?: string | null
  endedAt?: string | null
  failureReason?: string | null
  notes: string
  hasRecording: boolean
  recordingId?: string | null
  recordingStatus?: string | null
  recordingUrl?: string
  recordingDurationSec?: number
  isSimulated?: boolean
}

export interface FollowUp {
  id: string
  leadId: string
  customerName: string
  company: string
  phone: string
  branchId: string
  assignedToId: string
  scheduledFor: string
  status: 'pending' | 'completed' | 'overdue'
  priority: 'high' | 'medium' | 'low'
  note: string
}

export interface VirtualNumberSlot {
  slot: 1 | 2
  label: string
  didNumber: string
  providerRoute: string
  assignedBranches: string[]
  status: 'active' | 'standby' | 'degraded'
  concurrentChannels: number
  maxChannels: number
}

export type TelephonyServiceStatus =
  | 'calling_available'
  | 'calling_unavailable'
  | 'configuration_required'
  | 'simulation_mode'

export interface TelephonyProviderConfig {
  provider?: 'mock' | 'exotel' | 'plivo' | null
  providerName: string
  sipDomain: string
  region: string
  codec: 'Opus 48kHz' | 'G.711 u-law' | 'G.722 HD'
  recordingEncryption: 'AES-256-GCM'
  failoverEnabled: boolean
  healthStatus: 'healthy' | 'degraded'
  serviceStatus?: TelephonyServiceStatus
  statusLabel?: string
  supportsMidCallControls?: boolean
  hasCredentials?: boolean
  isSimulated?: boolean
  recordingRetentionDays?: number
  webhookUrls?: { exotel: string; plivo: string } | null
  latencyMs: number | null
  lastSyncedAt: string
  virtualSlots: [VirtualNumberSlot, VirtualNumberSlot]
}

export interface AppNotification {
  id: string
  kind: 'success' | 'info' | 'warning' | 'error' | 'incoming_call' | 'lead_assigned' | 'follow_up'
  title: string
  message: string
  timestamp: string
  read: boolean
  branchId?: string
  actionRoute?: RouteId
}

export interface ActivityLog {
  id: string
  actor: string
  role: UserRole
  branchId: string
  action: string
  target: string
  timestamp: string
  category: 'call' | 'crm' | 'system' | 'security'
}

export interface RolePermissionSet {
  role: UserRole
  label: string
  description: string
  canManageBranches: boolean
  canManageTeams: boolean
  canManageEmployees: boolean
  canImportLeads: boolean
  canAssignLeads: boolean
  canViewAllBranches: boolean
  canAccessRecordings: boolean
  canViewLiveOperations: boolean
  canConfigureTelephony: boolean
  canManagePermissions: boolean
}

export interface ActiveCallSession {
  callId: string
  backendCallId?: string
  leadId?: string
  customerName: string
  company?: string
  phone: string
  direction: 'inbound' | 'outbound'
  branchId: string
  extension: string
  state: SoftphoneState
  startedAtMs?: number
  elapsedSec: number
  muted: boolean
  onHold: boolean
  transferTarget?: string
  draftNotes: string
}
