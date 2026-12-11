import { apiClient, unwrapData, type ApiEnvelope } from './api'

export const recordingService = {
  async list(branchId?: string) {
    const params = branchId && branchId !== 'all' ? { branch_id: branchId } : undefined
    const { data } = await apiClient.get<ApiEnvelope<{ items: unknown[] }>>('/recordings', { params })
    return unwrapData(data).items
  },

  async getStatus(recordingId: string): Promise<{ status: string; durationSeconds: number; failureReason?: string | null }> {
    const { data } = await apiClient.get<
      ApiEnvelope<{ status: string; durationSeconds: number; failureReason?: string | null }>
    >(`/recordings/${recordingId}/status`)
    return unwrapData(data)
  },

  async getPlaybackUrl(recordingId: string): Promise<string> {
    const { data } = await apiClient.get<ApiEnvelope<{ playback_url: string }>>(
      `/recordings/${recordingId}/playback`,
    )
    return unwrapData(data).playback_url
  },

  async getDownloadUrl(recordingId: string): Promise<string> {
    const { data } = await apiClient.get<ApiEnvelope<{ download_url: string }>>(
      `/recordings/${recordingId}/download`,
    )
    return unwrapData(data).download_url
  },

  async deleteRecording(recordingId: string): Promise<void> {
    await apiClient.delete(`/recordings/${recordingId}`)
  },
}
