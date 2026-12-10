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
  if (!key) return null

  if (echoInstance) return echoInstance

  window.Pusher = Pusher

  const apiRoot =
    (import.meta.env.VITE_API_ROOT as string | undefined)?.replace(/\/$/, '') ??
    'http://localhost:8000'

  echoInstance = new Echo({
    broadcaster: 'reverb',
    key,
    wsHost: (import.meta.env.VITE_REVERB_HOST as string | undefined) ?? 'localhost',
    wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'http') === 'https',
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
