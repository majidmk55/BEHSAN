import { getPayload } from 'payload'
import config from '@/payload.config'
import { renderLegacyManagedPage } from '@/legacy/render'
import { legacyRoute } from '@/legacy/spec'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Type': 'text/html; charset=utf-8' }
const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params
  if (path.some((part) => !/^[a-zA-Z0-9_-]+$/.test(part))) return new Response('Not found', { status: 404, headers })
  const route = path.length ? `/${path.join('/')}/` : '/'
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: request.headers })
  if (!user || user.collection !== 'users') return new Response('برای مشاهده پیش‌نمایش وارد مدیریت شوید. <a href="/admin/login">ورود</a>', { status: 401, headers })
  const result = await payload.find({ collection: 'pages', where: { routePath: { equals: route } }, draft: true, limit: 1, overrideAccess: false, user })
  const page = result.docs[0]
  if (!page) return new Response('Not found', { status: 404, headers })
  if (!legacyRoute(route)) {
    const body = escape(page.body || '').replace(/\n/g, '<br>')
    return new Response(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${escape(page.title)}</title><link rel="stylesheet" href="/assets/style.css"></head><body><aside class="preview-banner">پیش‌نمایش خصوصی پیش‌نویس</aside><main class="wrap content"><h1>${escape(page.title)}</h1><p>${body}</p></main></body></html>`, { headers })
  }
  const rendered = await renderLegacyManagedPage(page)
  if (!rendered) return new Response('Not found', { status: 404, headers })
  const origin = 'http://local.invalid'
  const html = rendered.replace(/\b(href|src)=(['"])([^'"]+)\2/gi, (match, attr: string, quote: string, value: string) => {
    if (value.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) return match
    const url = new URL(value, origin + route)
    const pathname = url.pathname.replace(/\/index\.html$/i, '/')
    const target = attr.toLowerCase() === 'href' && legacyRoute(pathname.endsWith('/') ? pathname : `${pathname}/`)
      ? `/draft-preview${pathname.endsWith('/') ? pathname : `${pathname}/`}${url.hash}`
      : `${url.pathname}${url.search}${url.hash}`
    return `${attr}=${quote}${target}${quote}`
  }).replace(/<body([^>]*)>/i, '<body$1><aside class="preview-banner" role="note">پیش‌نمایش خصوصی پیش‌نویس</aside>')
  return new Response(html, { headers: { ...headers, 'Content-Security-Policy': "form-action 'self'; base-uri 'self'; frame-ancestors 'self'" } })
}
