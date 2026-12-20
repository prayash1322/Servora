import type { NextRequest } from 'next/server'

type RouteContext = { params: Promise<{ path: string[] }> }

const routes = {
  GET: new Set(['admin/auth/me', 'admin/overview', 'admin/providers', 'categories', 'admin/catalog/services', 'admin/catalog/offers']),
  POST: new Set(['admin/auth/login', 'admin/auth/logout', 'admin/catalog/categories', 'admin/catalog/services', 'admin/catalog/offers', 'admin/catalog/offers/status']),
  PATCH: new Set<string>(),
}
const providerPath = 'admin/providers/[a-f0-9]{24}'
const documentPath = `${providerPath}/documents/[a-f0-9]{24}`
const documentContent = new RegExp(`^${documentPath}/content$`, 'i')
const documentList = new RegExp(`^${providerPath}/documents$`, 'i')
const reviewPath = new RegExp(`^(?:${documentPath}|${providerPath}/(?:approve|reject|suspend|restore))$`, 'i')
const serviceStatusPath = /^admin\/catalog\/services\/[a-z0-9_-]{2,100}\/(?:status|pricing)$/i
const assignmentPath = /^admin\/bookings\/[a-f0-9]{24}\/assign$/i
const fileTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])
const cookieName = 'servora_admin_session'
const noStore = { 'cache-control': 'no-store' }
const maxBodyBytes = 100 * 1024

async function readMutationBody(request: NextRequest, upload: boolean) {
  const reader = request.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let bytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return new Uint8Array(Buffer.concat(chunks, bytes))
      bytes += value.byteLength
      if (bytes > (upload ? 4 * 1024 * 1024 : maxBodyBytes)) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
}

function error(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status, headers: noStore })
}

async function forward(request: NextRequest, context: RouteContext, method: keyof typeof routes) {
  const path = (await context.params).path.join('/')
  const file = method === 'GET' && documentContent.test(path)
  const dynamicPath = file || (method === 'GET' && documentList.test(path)) || (method === 'PATCH' && (reviewPath.test(path) || assignmentPath.test(path) || serviceStatusPath.test(path)))
  if (!dynamicPath && !routes[method].has(path)) return error(404, 'NOT_FOUND', 'Unknown operation.')

  const local = process.env.NODE_ENV === 'development'
  const appOrigin = process.env.ADMIN_APP_ORIGIN || (local ? 'http://localhost:3100' : '')
  if (method !== 'GET' && (!appOrigin || request.headers.get('origin') !== appOrigin)) {
    return error(403, 'ORIGIN_FORBIDDEN', 'Open the admin app from its configured address.')
  }

  const api = process.env.ADMIN_API_BASE_URL || (local ? 'http://localhost:3000/api' : '')
  const upstreamBase = URL.parse(api)
  if (!upstreamBase || upstreamBase.username || upstreamBase.password || upstreamBase.search || upstreamBase.hash
    || (upstreamBase.protocol !== 'https:' && !(local && upstreamBase.protocol === 'http:'))) {
    return error(503, 'API_NOT_CONFIGURED', 'The Servora API address is invalid.')
  }

  const headers = new Headers({ accept: 'application/json' })
  const token = request.cookies.get(cookieName)?.value
  if (token && /^[A-Za-z0-9_-]+$/.test(token)) headers.set('cookie', `${cookieName}=${token}`)
  try {
    const contentType = request.headers.get('content-type') || ''
    const upload = path === 'admin/catalog/services' && method === 'POST' && /^multipart\/form-data;/i.test(contentType)
    const body = method === 'GET' ? undefined : await readMutationBody(request, upload)
    if (body === null) return error(413, 'BODY_TOO_LARGE', 'The request is too large.')
    if (body) headers.set('content-type', upload ? contentType : 'application/json')
    const url = new URL(`${upstreamBase.href.replace(/\/$/, '')}/${path}`)
    if (path === 'admin/providers') {
      const status = request.nextUrl.searchParams.get('status')
      const allowed = ['pending', 'approved', 'rejected', 'suspended']
      if (status && allowed.includes(status)) url.searchParams.set('status', status)
    }
    const upstream = await fetch(url, {
      method, headers, body, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(path === 'admin/auth/me' ? 60_000 : upload ? 30_000 : 10_000),
    })
    const output = new Headers(noStore)
    output.set('content-type', upstream.headers.get('content-type') ?? 'application/json')
    if (file && upstream.ok) {
      if (!fileTypes.has(output.get('content-type') ?? '')) {
        return error(502, 'KYC_FILE_UNAVAILABLE', 'Could not open the document.')
      }
      output.set('cache-control', 'private, no-store')
      output.set('content-disposition', upstream.headers.get('content-disposition') ?? 'inline')
      output.set('x-content-type-options', 'nosniff')
      output.set('cross-origin-resource-policy', 'same-origin')
      output.set('referrer-policy', 'no-referrer')
      output.set('content-security-policy', "frame-ancestors 'none'; base-uri 'none'")
    }
    if (path === 'admin/auth/login' || path === 'admin/auth/logout') {
      for (const value of upstream.headers.getSetCookie()) {
        if (value.startsWith(`${cookieName}=`) && !/;\s*domain=/i.test(value)) {
          output.append('set-cookie', !local && !/;\s*secure(?:;|$)/i.test(value) ? `${value}; Secure` : value)
        }
      }
    }
    return new Response(upstream.body, { status: upstream.status, headers: output })
  } catch {
    return error(502, 'API_UNAVAILABLE', 'The Servora API is unavailable.')
  }
}

export function GET(request: NextRequest, context: RouteContext) {
  return forward(request, context, 'GET')
}

export function POST(request: NextRequest, context: RouteContext) {
  return forward(request, context, 'POST')
}

export function PATCH(request: NextRequest, context: RouteContext) {
  return forward(request, context, 'PATCH')
}
