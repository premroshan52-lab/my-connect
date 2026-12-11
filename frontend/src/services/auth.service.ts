import { apiClient, ensureSanctumCsrfCookie, resetCsrfState, unwrapData, type ApiEnvelope } from './api'
import type { RolePermissionSet, UserAccount } from '@/types/erp'

export interface AuthUserPayload extends UserAccount {
  permissions?: Partial<RolePermissionSet>
  preferences?: {
    theme: 'aura-light' | 'aura-midnight' | 'aura-zen'
    accent: 'iris' | 'mint' | 'amber' | 'sage'
    density: 'comfortable' | 'compact'
    animationIntensity: 'full' | 'subtle' | 'minimal'
    reducedMotion: boolean
    useSystemTheme: boolean
    sidebarExpanded: boolean
    timezone: string
  } | null
}

export const authService = {
  async login(email: string, password: string, remember = true): Promise<AuthUserPayload> {
    await ensureSanctumCsrfCookie()
    const { data } = await apiClient.post<ApiEnvelope<{ user?: AuthUserPayload }> | string>(
      '/auth/login',
      {
        email,
        password,
        remember,
      },
    )

    if (typeof data === 'object' && data !== null && data.data?.user) {
      return data.data.user
    }

    // If login returned 2xx with an empty body, verify the authenticated session via /auth/me
    return await authService.me()
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout')
    resetCsrfState()
  },

  async me(): Promise<AuthUserPayload> {
    const { data } = await apiClient.get<ApiEnvelope<{ user: AuthUserPayload }>>('/auth/me')
    return unwrapData(data).user
  },

  async forgotPassword(email: string): Promise<string> {
    await ensureSanctumCsrfCookie()
    const { data } = await apiClient.post<ApiEnvelope<null>>('/auth/forgot-password', { email })
    return data.message
  },

  async changePassword(currentPassword: string, password: string, passwordConfirmation: string) {
    const { data } = await apiClient.put<ApiEnvelope<null>>('/auth/change-password', {
      current_password: currentPassword,
      password,
      password_confirmation: passwordConfirmation,
    })
    return data.message
  },

  async updatePresence(status: 'online' | 'available' | 'busy' | 'away' | 'offline') {
    const { data } = await apiClient.put<ApiEnvelope<{ status: string }>>('/user/presence', {
      status,
    })
    return unwrapData(data)
  },

  async heartbeatPresence() {
    const { data } = await apiClient.post<ApiEnvelope<{ status: string; ttl_seconds: number }>>(
      '/user/presence/heartbeat',
    )
    return unwrapData(data)
  },
}
