import Echo from 'laravel-echo'
import Pusher, { type ChannelAuthorizationCallback } from 'pusher-js'
import { apiClient, ensureSanctumCsrfCookie } from './api'

declare global {
  interface Window {
    Pusher: typeof Pusher
  }
}

let echoInstance: Echo<'reverb'> | null = null
let activeEchoUserId: string | null = null

export function getEchoClient(authenticatedUserId?: string): Echo<'reverb'> | null {
  const isProdNonLocal =
    typeof window !== 'undefined' &&
    import.meta.env.PROD &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname)

  const rawKey = (import.meta.env.VITE_REVERB_APP_KEY as string | undefined)?.trim()
  const key = rawKey || undefined
  const rawHost = (import.meta.env.VITE_REVERB_HOST as string | undefined)?.trim()

  // Never connect to localhost from a deployed production origin
  const wsHost =
    isProdNonLocal && (!rawHost || rawHost === 'localhost' || rawHost === '127.0.0.1')
      ? 'bunkbed-customs-stress.ngrok-free.dev'
      : rawHost || (import.meta.env.DEV ? 'localhost' : undefined)

  if (!key || !wsHost) return null

  if (authenticatedUserId && activeEchoUserId && activeEchoUserId !== authenticatedUserId) {
    disconnectEcho()
  }

  if (echoInstance) return echoInstance

  activeEchoUserId = authenticatedUserId ?? null

  window.Pusher = Pusher

  const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''
  const rawApiRoot = (import.meta.env.VITE_API_ROOT as string | undefined)?.trim().replace(/\/$/, '')

  const apiRoot = isProdNonLocal
    ? rawApiRoot && !rawApiRoot.includes('localhost') && !rawApiRoot.includes('ngrok')
      ? rawApiRoot
      : ''
    : rawApiRoot !== undefined
      ? rawApiRoot
      : rawApiUrl.startsWith('http')
        ? rawApiUrl.replace(/\/api\/v1$/, '')
        : rawApiUrl.startsWith('/')
          ? ''
          : import.meta.env.DEV
            ? 'http://localhost:8000'
            : ''

  const useTls =
    isProdNonLocal ||
    ((import.meta.env.VITE_REVERB_SCHEME as string | undefined) ??
      (import.meta.env.PROD ? 'https' : 'http')) === 'https'

  const rawPort = import.meta.env.VITE_REVERB_PORT as string | undefined
  const port =
    isProdNonLocal && (!rawPort || rawPort === '8080')
      ? 443
      : Number(rawPort ?? (useTls ? 443 : 8080))

  echoInstance = new Echo({
    broadcaster: 'reverb',
    key,
    wsHost,
    wsPort: port,
    wssPort: port,
    forceTLS: useTls,
    disableStats: true,
    activityTimeout: 30000,
    pongTimeout: 10000,
    enabledTransports: useTls ? ['wss', 'ws'] : ['ws', 'wss'],
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: ChannelAuthorizationCallback) => {
        void ensureSanctumCsrfCookie()
          .then(() =>
            apiClient.post<NonNullable<Parameters<ChannelAuthorizationCallback>[1]>>(
              '/broadcasting/auth',
              {
                socket_id: socketId,
                channel_name: channel.name,
              },
              {
                // Override apiClient's '/api/v1' baseURL so Laravel's '/broadcasting/auth' is hit directly
                baseURL: apiRoot,
              },
            ),
          )
          .then((response) => callback(null, response.data))
          .catch((error: Error) => callback(error, null))
      },
    }),
  })

  return echoInstance
}

export function disconnectEcho(): void {
  if (echoInstance) {
    try {
      echoInstance.leaveAllChannels()
    } catch {
      // Ignore leave errors during teardown
    }
    echoInstance.disconnect()
    echoInstance = null
  }
  activeEchoUserId = null
}
