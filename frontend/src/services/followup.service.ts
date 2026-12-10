import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { FollowUp } from '@/types/erp'

export const followupService = {
  async list(branchId?: string): Promise<FollowUp[]> {
    const params = branchId && branchId !== 'all' ? { branch_id: branchId } : undefined
    const { data } = await apiClient.get<ApiEnvelope<{ items: FollowUp[] }>>('/follow-ups', {
      params,
    })
    return unwrapData(data).items
  },

  async create(payload: {
    lead_id?: number
    customer_id?: number
    title: string
    notes?: string
    priority?: string
    scheduled_at: string
  }): Promise<FollowUp> {
    const { data } = await apiClient.post<ApiEnvelope<FollowUp>>('/follow-ups', payload)
    return unwrapData(data)
  },

  async complete(followUpId: string): Promise<FollowUp> {
    const { data } = await apiClient.post<ApiEnvelope<FollowUp>>(
      `/follow-ups/${followUpId}/complete`,
    )
    return unwrapData(data)
  },

  async reschedule(followUpId: string, scheduledAt: string): Promise<FollowUp> {
    const { data } = await apiClient.post<ApiEnvelope<FollowUp>>(
      `/follow-ups/${followUpId}/reschedule`,
      { scheduled_at: scheduledAt },
    )
    return unwrapData(data)
  },
}
