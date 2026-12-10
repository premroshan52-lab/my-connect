export const config = {
  api: {
    bodyParser: false,
  },
}

const BACKEND_ORIGIN = (
  process.env.BACKEND_PROXY_URL || 'https://bunkbed-customs-stress.ngrok-free.dev'
).replace(/\/$/, '')

async function readRawBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  const chunks = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined
}

export default async function handler(req, res) {
  try {
    const incomingUrl = new URL(req.url, `https://${req.headers.host || 'localhost'}`)
    const targetPath = incomingUrl.searchParams.get('__path') || incomingUrl.pathname
    incomingUrl.searchParams.delete('__path')
    const queryString = incomingUrl.searchParams.toString()
    const targetUrl = `${BACKEND_ORIGIN}${targetPath}${queryString ? `?${queryString}` : ''}`

    const forwardHeaders = new Headers()
    const passthrough = [
      'accept',
      'accept-language',
      'authorization',
      'content-type',
      'cookie',
      'origin',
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

    const contentType = upstream.headers.get('content-type')
    if (contentType) res.setHeader('Content-Type', contentType)

    const contentDisposition = upstream.headers.get('content-disposition')
    if (contentDisposition) res.setHeader('Content-Disposition', contentDisposition)

    const cacheControl = upstream.headers.get('cache-control')
    if (cacheControl) res.setHeader('Cache-Control', cacheControl)

    const buffer = Buffer.from(await upstream.arrayBuffer())
    res.status(upstream.status).send(buffer)
  } catch (error) {
    res.status(502).json({
      success: false,
      message: 'Unable to reach backend proxy target.',
      errors: { proxy: [error instanceof Error ? error.message : 'Upstream error'] },
    })
  }
}
