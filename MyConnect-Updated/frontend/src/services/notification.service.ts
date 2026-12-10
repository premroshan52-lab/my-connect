import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { AppNotification } from '@/types/erp'

export const notificationService = {
  async list(): Promise<AppNotification[]> {
    const { data } = await apiClient.get<ApiEnvelope<AppNotification[]>>('/notifications')
    return unwrapData(data)
  },

  async markRead(id: string): Promise<void> {
    await apiClient.post(`/notifications/${id}/read`)
  },

  async markAllRead(): Promise<void> {
    await apiClient.post('/notifications/read-all')
  },
}
