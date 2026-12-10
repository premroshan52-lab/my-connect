import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { CallOutcome, CallRecord } from '@/types/erp'

export const callService = {
  async list(branchId?: string): Promise<CallRecord[]> {
    const params = branchId && branchId !== 'all' ? { branch_id: branchId } : undefined
    const { data } = await apiClient.get<ApiEnvelope<{ items: CallRecord[] }>>('/calls', { params })
    return unwrapData(data).items
  },

  async live(): Promise<{ active_calls: CallRecord[]; pending_disposition: CallRecord | null }> {
    const { data } = await apiClient.get<
      ApiEnvelope<{ active_calls: CallRecord[]; pending_disposition: CallRecord | null }>
    >('/calls/live')
    return unwrapData(data)
  },

  async initiate(payload: {
    to_number?: string
    lead_id?: number
    customer_id?: number
  }): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>('/calls/initiate', payload)
    return unwrapData(data)
  },

  async simulateIncoming(leadId?: number): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>('/calls/simulate-incoming', {
      lead_id: leadId,
    })
    return unwrapData(data)
  },

  async answer(callId: string): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/answer`)
    return unwrapData(data)
  },

  async reject(callId: string): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/reject`)
    return unwrapData(data)
  },

  async hold(callId: string): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/hold`)
    return unwrapData(data)
  },

  async resume(callId: string): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/resume`)
    return unwrapData(data)
  },

  async transfer(callId: string, targetExtension: string): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/transfer`, {
      target_extension: targetExtension,
    })
    return unwrapData(data)
  },

  async end(callId: string): Promise<CallRecord> {
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/end`)
    return unwrapData(data)
  },

  async submitDisposition(
    callId: string,
    payload: {
      outcome: CallOutcome
      notes: string
      follow_up_required?: boolean
      follow_up_at?: string
    },
  ) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      `/calls/${callId}/disposition`,
      payload,
    )
    return unwrapData(data)
  },

  async telephonySettings() {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>('/telephony/settings')
    return unwrapData(data)
  },

  async updateTelephonySettings(payload: {
    provider: 'mock' | 'exotel' | 'plivo'
    account_reference?: string
    incoming_number: string
    outgoing_number: string
    recording_retention_days?: number
    credentials?: Record<string, string>
  }) {
    const { data } = await apiClient.put<ApiEnvelope<unknown>>('/telephony/settings', payload)
    return unwrapData(data)
  },

  async verifyTelephony() {
    const { data } = await apiClient.post<
      ApiEnvelope<{
        provider: string
        reachable: boolean
        is_simulated: boolean
        latency_ms: number | null
        message: string
      }>
    >('/telephony/verify')
    return unwrapData(data)
  },
}
