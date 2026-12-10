import type {
  CallRecord,
  Lead,
  TelephonyProviderConfig,
  UserAccount,
  UserRole,
} from '@/types/erp'

/**
 * Laravel Sanctum / REST API Integration Adapter.
 * When VITE_API_BASE_URL is configured, requests route directly to the Laravel backend,
 * which enforces server-side RBAC, branch isolation, and recording authorization.
 * Without a live API URL, the application operates transparently in Demo Mode.
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export const isLiveBackendConfigured = Boolean(API_BASE_URL)

export interface ApiRequestOptions extends RequestInit {
  token?: string | null
}

async function apiFetch<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('LIVE_BACKEND_NOT_CONFIGURED')
  }

  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`)
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(text || `HTTP ${response.status}`)
  }

  return (await response.json()) as T
}

export const laravelApiAdapter = {
  auth: {
    login: (email: string, password: string) =>
      apiFetch<{ user: UserAccount; token: string }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    logout: (token?: string | null) =>
      apiFetch<void>('/api/v1/auth/logout', { method: 'POST', token }),
  },
  leads: {
    list: (branchId?: string, token?: string | null) =>
      apiFetch<Lead[]>(`/api/v1/leads${branchId ? `?branch_id=${encodeURIComponent(branchId)}` : ''}`, {
        token,
      }),
    updateStage: (leadId: string, stage: Lead['stage'], token?: string | null) =>
      apiFetch<Lead>(`/api/v1/leads/${leadId}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage }),
        token,
      }),
    importFile: (file: File, branchId: string, token?: string | null) => {
      const form = new FormData()
      form.append('file', file)
      form.append('branch_id', branchId)
      return apiFetch<{ imported: number; leads: Lead[] }>('/api/v1/leads/import', {
        method: 'POST',
        body: form,
        token,
      })
    },
  },
  calls: {
    list: (role: UserRole, token?: string | null) =>
      apiFetch<CallRecord[]>('/api/v1/calls', {
        headers: { 'X-Client-Role-Hint': role },
        token,
      }),
    submitDisposition: (
      callId: string,
      payload: { outcome: CallRecord['outcome']; notes: string; followUpAt?: string },
      token?: string | null,
    ) =>
      apiFetch<CallRecord>(`/api/v1/calls/${callId}/disposition`, {
        method: 'POST',
        body: JSON.stringify(payload),
        token,
      }),
  },
  telephony: {
    updateConfig: (config: TelephonyProviderConfig, token?: string | null) =>
      apiFetch<TelephonyProviderConfig>('/api/v1/super-admin/telephony-provider', {
        method: 'PUT',
        body: JSON.stringify(config),
        token,
      }),
  },
}
