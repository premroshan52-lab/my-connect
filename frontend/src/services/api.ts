import axios, { type AxiosError } from 'axios'
import { toast } from 'sonner'

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
const API_ROOT =
  (import.meta.env.VITE_API_ROOT as string | undefined)?.replace(/\/$/, '') ??
  (API_URL ? API_URL.replace(/\/api\/v1$/, '') : '')

export const isBackendConfigured = Boolean(API_URL)

export interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
  errors?: Record<string, string[]>
}

export const apiClient = axios.create({
  baseURL: API_URL || 'http://localhost:8000/api/v1',
  withCredentials: true,
  withXSRFToken: true,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

let csrfInitialized = false

export async function ensureSanctumCsrfCookie(): Promise<void> {
  if (!API_ROOT || csrfInitialized) return
  await axios.get(`${API_ROOT}/sanctum/csrf-cookie`, {
    withCredentials: true,
  })
  csrfInitialized = true
}

export function resetCsrfState(): void {
  csrfInitialized = false
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; errors?: Record<string, string[]> }>) => {
    const status = error.response?.status
    const msg = error.response?.data?.message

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
