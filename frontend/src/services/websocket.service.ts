import Echo from 'laravel-echo'
import Pusher, { type ChannelAuthorizationCallback } from 'pusher-js'
import { apiClient } from './api'

declare global {
  interface Window {
    Pusher: typeof Pusher
  }
}

let echoInstance: Echo<'reverb'> | null = null

export function getEchoClient(): Echo<'reverb'> | null {
  const key = import.meta.env.VITE_REVERB_APP_KEY as string | undefined
  const wsHost =
    (import.meta.env.VITE_REVERB_HOST as string | undefined) ??
    (import.meta.env.DEV ? 'localhost' : undefined)
  if (!key || !wsHost) return null

  if (echoInstance) return echoInstance

  window.Pusher = Pusher

  const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''
  const rawApiRoot = (import.meta.env.VITE_API_ROOT as string | undefined)?.trim().replace(/\/$/, '')
  const apiRoot =
    rawApiRoot !== undefined
      ? rawApiRoot
      : rawApiUrl.startsWith('http')
        ? rawApiUrl.replace(/\/api\/v1$/, '')
        : rawApiUrl.startsWith('/')
          ? ''
          : import.meta.env.DEV
            ? 'http://localhost:8000'
            : ''

  const scheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) ?? (import.meta.env.PROD ? 'https' : 'http')
  const port = Number(import.meta.env.VITE_REVERB_PORT ?? (scheme === 'https' ? 443 : 8080))

  echoInstance = new Echo({
    broadcaster: 'reverb',
    key,
    wsHost,
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: ChannelAuthorizationCallback) => {
        apiClient
          .post<NonNullable<Parameters<ChannelAuthorizationCallback>[1]>>(`${apiRoot}/broadcasting/auth`, {
            socket_id: socketId,
            channel_name: channel.name,
          })
          .then((response) => callback(null, response.data))
          .catch((error: Error) => callback(error, null))
      },
    }),
  })

  return echoInstance
}

export function disconnectEcho(): void {
  if (echoInstance) {
    echoInstance.disconnect()
    echoInstance = null
  }
}
