import { apiClient, unwrapData, type ApiEnvelope } from './api'

function resolveStreamUrl(rawUrl: string): string {
  if (!rawUrl) return rawUrl
  // Preserve exact signed query string without re-serializing parameters
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    return rawUrl
  }
  const base = (apiClient.defaults.baseURL || '').replace(/\/$/, '')
  if (base.startsWith('http://') || base.startsWith('https://')) {
    const origin = base.replace(/\/api\/v1$/, '')
    return `${origin}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`
  }
  return rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`
}

export const recordingService = {
  async list(branchId?: string) {
    const params = branchId && branchId !== 'all' ? { branch_id: branchId } : undefined
    const { data } = await apiClient.get<ApiEnvelope<{ items: unknown[] }>>('/recordings', { params })
    return unwrapData(data).items
  },

  async getStatus(
    recordingId: string,
  ): Promise<{ status: string; durationSeconds: number; failureReason?: string | null }> {
    const { data } = await apiClient.get<
      ApiEnvelope<{ status: string; durationSeconds: number; failureReason?: string | null }>
    >(`/recordings/${recordingId}/status`)
    return unwrapData(data)
  },

  async getPlaybackUrl(recordingId: string): Promise<string> {
    const { data } = await apiClient.get<ApiEnvelope<{ playback_url: string }>>(
      `/recordings/${recordingId}/playback`,
    )
    return resolveStreamUrl(unwrapData(data).playback_url)
  },

  async getDownloadUrl(recordingId: string): Promise<string> {
    const { data } = await apiClient.get<ApiEnvelope<{ download_url: string }>>(
      `/recordings/${recordingId}/download`,
    )
    return resolveStreamUrl(unwrapData(data).download_url)
  },

  async downloadFile(recordingId: string, filename = `recording-${recordingId}.mp3`): Promise<void> {
    const url = await this.getDownloadUrl(recordingId)
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'ngrok-skip-browser-warning': 'true',
      },
    })

    const contentType = (response.headers.get('content-type') || '').toLowerCase()
    if (!response.ok || contentType.includes('application/json') || contentType.includes('text/html')) {
      let msg = `Download failed (HTTP ${response.status}).`
      if (contentType.includes('application/json')) {
        const errBody = (await response.json().catch(() => null)) as { message?: string } | null
        if (errBody?.message) msg = errBody.message
      }
      throw new Error(msg)
    }

    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    try {
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  },

  async deleteRecording(recordingId: string): Promise<void> {
    await apiClient.delete(`/recordings/${recordingId}`)
  },
}
