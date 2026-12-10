import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { toast } from 'sonner'

const RAW_API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''
const isSameOriginProxyHost =
  typeof window !== 'undefined' &&
  import.meta.env.PROD &&
  window.location.hostname.endsWith('.vercel.app')

// On Vercel, always route through same-origin /api/v1 proxy so Sanctum cookies & XSRF-TOKEN stay first-party
const API_URL =
  isSameOriginProxyHost && RAW_API_URL.includes('ngrok')
    ? '/api/v1'
    : RAW_API_URL || (import.meta.env.DEV ? 'http://localhost:8000/api/v1' : '/api/v1')

const RAW_API_ROOT = (import.meta.env.VITE_API_ROOT as string | undefined)?.trim().replace(/\/$/, '')
const API_ROOT =
  isSameOriginProxyHost && RAW_API_URL.includes('ngrok')
    ? ''
    : RAW_API_ROOT !== undefined
      ? RAW_API_ROOT
      : API_URL.startsWith('http')
        ? API_URL.replace(/\/api\/v1$/, '')
        : ''

export const isBackendConfigured = Boolean(RAW_API_URL) || import.meta.env.PROD

export interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
  errors?: Record<string, string[]>
}

export const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  timeout: 20000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
})

let csrfInitialized = false

function hasXsrfCookie(): boolean {
  if (typeof document === 'undefined') return false
  return document.cookie.split(';').some((c) => c.trim().startsWith('XSRF-TOKEN='))
}

export async function ensureSanctumCsrfCookie(): Promise<void> {
  if (!isBackendConfigured) return
  if (csrfInitialized && hasXsrfCookie()) return
  await axios.get(`${API_ROOT}/sanctum/csrf-cookie`, {
    withCredentials: true,
    headers: {
      'ngrok-skip-browser-warning': 'true',
    },
  })
  csrfInitialized = true
}

export function resetCsrfState(): void {
  csrfInitialized = false
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; errors?: Record<string, string[]> }>) => {
    const status = error.response?.status
    const msg = error.response?.data?.message
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _csrfRetried?: boolean })
      | undefined

    // Automatically refresh Sanctum CSRF cookie once on 419 expiry
    if (status === 419 && originalRequest && !originalRequest._csrfRetried) {
      originalRequest._csrfRetried = true
      csrfInitialized = false
      await ensureSanctumCsrfCookie()
      return apiClient.request(originalRequest)
    }

    if (status === 401) {
      // Handled gracefully by auth restoration / login state
    } else if (status === 403) {
      toast.error(msg || 'Access denied for this action.')
    } else if (status === 404) {
      toast.error(msg || 'Requested record was not found.')
    } else if (status === 422) {
      const firstErr = Object.values(error.response?.data?.errors ?? {})[0]?.[0]
      toast.error(firstErr || msg || 'Please check the submitted fields.')
    } else if (status === 429) {
      toast.error('Too many requests. Please wait a moment and try again.')
    } else if (status && status >= 500) {
      toast.error(msg || 'Server error encountered. Please retry.')
    }

    return Promise.reject(error)
  },
)

export function unwrapData<T>(payload: ApiEnvelope<T>): T {
  return payload.data
}
