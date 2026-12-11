import { Readable } from 'node:stream'

export const config = {
  api: {
    bodyParser: false,
  },
}

const BACKEND_ORIGIN = (
  process.env.BACKEND_PROXY_URL || 'https://bunkbed-customs-stress.ngrok-free.dev'
).replace(/\/$/, '')

const ALLOWED_PATH_PREFIXES = ['/api/', '/sanctum/', '/broadcasting/']

function isAllowedTargetPath(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return false
  if (targetPath.includes('://') || targetPath.includes('..') || targetPath.includes('\\')) {
    return false
  }
  return ALLOWED_PATH_PREFIXES.some((prefix) => targetPath.startsWith(prefix))
}

function extractRawQueryWithoutInternalParams(rawUrl) {
  const qIndex = rawUrl.indexOf('?')
  if (qIndex === -1) return ''
  const rawQuery = rawUrl.slice(qIndex + 1)
  if (!rawQuery) return ''
  // Preserve exact parameter order & encoding for Laravel signed URLs
  return rawQuery
    .split('&')
    .filter((part) => part.length > 0 && !part.startsWith('__path='))
    .join('&')
}

async function readRawBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  const chunks = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined
}

export default async function handler(req, res) {
  const abortController = new AbortController()
  const onClose = () => abortController.abort()
  req.on('close', onClose)

  try {
    const incomingUrl = new URL(req.url, `https://${req.headers.host || 'localhost'}`)
    const targetPath = incomingUrl.searchParams.get('__path') || incomingUrl.pathname

    if (!isAllowedTargetPath(targetPath)) {
      res.status(400).json({
        success: false,
        message: 'Invalid proxy target path.',
      })
      return
    }

    const rawQuery = extractRawQueryWithoutInternalParams(req.url)
    const targetUrl = `${BACKEND_ORIGIN}${targetPath}${rawQuery ? `?${rawQuery}` : ''}`

    const forwardHeaders = new Headers()
    const passthrough = [
      'accept',
      'accept-language',
      'authorization',
      'content-type',
      'cookie',
      'if-range',
      'origin',
      'range',
      'referer',
      'user-agent',
      'x-requested-with',
      'x-xsrf-token',
      'x-socket-id',
    ]

    for (const key of passthrough) {
      const value = req.headers[key]
      if (typeof value === 'string' && value.length > 0) {
        forwardHeaders.set(key, value)
      }
    }

    forwardHeaders.set('ngrok-skip-browser-warning', 'true')
    forwardHeaders.set('x-forwarded-host', req.headers.host || '')
    forwardHeaders.set('x-forwarded-proto', 'https')

    const body = await readRawBody(req)

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body,
      redirect: 'manual',
      signal: abortController.signal,
    })

    // Forward all Set-Cookie headers as host-only cookies on the Vercel origin
    const setCookies =
      typeof upstream.headers.getSetCookie === 'function'
        ? upstream.headers.getSetCookie()
        : []

    if (setCookies.length > 0) {
      const rewrittenCookies = setCookies.map((cookie) =>
        cookie.replace(/;\s*domain=[^;]+/gi, ''),
      )
      res.setHeader('Set-Cookie', rewrittenCookies)
    }

    const responseHeaders = [
      'content-type',
      'content-disposition',
      'content-range',
      'accept-ranges',
      'content-length',
      'cache-control',
      'etag',
      'last-modified',
    ]

    for (const headerName of responseHeaders) {
      const value = upstream.headers.get(headerName)
      if (value) {
        res.setHeader(headerName, value)
      }
    }

    res.status(upstream.status)

    if (req.method === 'HEAD' || !upstream.body) {
      res.end()
      return
    }

    const nodeStream = Readable.fromWeb(upstream.body)
    nodeStream.on('error', () => {
      if (!res.writableEnded) res.end()
    })
    nodeStream.pipe(res)
  } catch (error) {
    if (abortController.signal.aborted) {
      if (!res.writableEnded) res.end()
      return
    }
    res.status(502).json({
      success: false,
      message: 'Unable to reach backend proxy target.',
      errors: { proxy: [error instanceof Error ? error.message : 'Upstream error'] },
    })
  } finally {
    req.off('close', onClose)
  }
}
