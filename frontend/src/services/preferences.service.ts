import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { AccentId, AnimationIntensity, DensityMode, ThemeId } from '@/types/erp'

export interface UserPreferencesPayload {
  theme: ThemeId
  accent: AccentId
  density: DensityMode
  animationIntensity: AnimationIntensity
  reducedMotion: boolean
  useSystemTheme: boolean
  sidebarExpanded?: boolean
  timezone?: string
}

export const preferencesService = {
  async get(): Promise<UserPreferencesPayload> {
    const { data } = await apiClient.get<ApiEnvelope<UserPreferencesPayload>>('/user/preferences')
    return unwrapData(data)
  },

  async save(payload: Partial<UserPreferencesPayload>): Promise<UserPreferencesPayload> {
    const { data } = await apiClient.put<ApiEnvelope<UserPreferencesPayload>>(
      '/user/preferences',
      payload,
    )
    return unwrapData(data)
  },
}
