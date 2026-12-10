import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { ActivityLog } from '@/types/erp'

export const dashboardService = {
  async overview(params?: { range?: string; branch_id?: string }) {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, number>>>('/dashboard/overview', {
      params,
    })
    return unwrapData(data)
  },

  async callTrends(params?: { range?: string; branch_id?: string }) {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>('/dashboard/call-trends', {
      params,
    })
    return unwrapData(data)
  },

  async recentActivity(): Promise<ActivityLog[]> {
    const { data } = await apiClient.get<ApiEnvelope<ActivityLog[]>>('/dashboard/recent-activity')
    return unwrapData(data)
  },
}
