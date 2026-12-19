import { editorialPreviewUser } from '@/utils/editorial-preview'
import { configuredHttpsOrigin, canonicalUrl, serializeStructuredData } from '@/utils/seo-policy'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { renderPublishedPrimaryNavigation } from '@/utils/navigation'
import { renderApprovedContentIndex } from '@/utils/content-index'
import { renderLegacyManagedPage } from '@/legacy/render'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function notFound() {
  return new Response('Not found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'private, no-store',
    },
  })
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] as string)
}


function renderManagedPreview(page: {
  title: string
  body?: string | null
  seoTitle?: string | null
  seoDescription?: string | null
  canonicalPath?: string | null
}): string {
  const title = page.seoTitle || page.title
  const description = page.seoDescription || 'پیش‌نمایش محتوای مدیریت‌شده بهسان.'
  const text = (page.body ?? '').split(/\n{2,}/).map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('\n')
  const origin = configuredHttpsOrigin(process.env.BEHSAN_PUBLIC_ORIGIN)
  const url = canonicalUrl(origin, page.canonicalPath)
  const canonical = url ? `<link rel="canonical" href="${escapeHtml(url)}">` : ''
  const structured = serializeStructuredData({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    inLanguage: 'fa',
  })
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="description" content="${escapeHtml(description)}"><title>${escapeHtml(title)}</title>${canonical}<link rel="stylesheet" href="/assets/style.css"><link rel="icon" type="image/svg+xml" href="/assets/favicon.svg"><script type="application/ld+json">${structured}</script></head><body class="inner"><aside class="preview-banner" role="note">نسخهٔ پیش‌نمایش خصوصی بهسان | محتوای این صفحه تا تأیید نهایی عمومی نمی‌شود.</aside><a class="skip" href="#main">رفتن به محتوا</a><header><div class="wrap nav"><a class="brand" href="/">بهسان</a><nav aria-label="منوی اصلی"><a href="/">خانه</a><a href="/services/index.html">خدمات</a><a href="/learn/index.html">آموزش سلامت</a><a href="/about/contact/index.html">تماس</a></nav></div></header><main id="main"><section class="banner"><div class="wrap"><h1>${escapeHtml(page.title)}</h1></div></section><article class="wrap content">${text}</article></main><footer><div class="wrap"><p class="notice">پیش‌نمایش خصوصی بهسان — مطالب نیازمند بررسی و تأیید هستند.</p></div></footer></body></html>`
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path: segments = [] } = await params
  if (segments.some((segment) => segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('/'))) return notFound()

  const routeSegments = segments.at(-1)?.toLowerCase() === 'index.html' ? segments.slice(0, -1) : segments
  const routePath = routeSegments.length === 0 ? '/' : `/${routeSegments.join('/')}/`
  const requestedPage = Number(new URL(request.url).searchParams.get('page') || '1')
  const pageNumber = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1
  try {
    const payload = await getPayload({ config: await config })
    const managed = await payload.find({
      collection: 'pages',
      where: { routePath: { equals: routePath } },
      limit: 1,
      // Resolve ownership before checking visibility. A withdrawn managed page
      // must never fall back to its old static copy.
      overrideAccess: true,
    })
    const page = managed.docs[0]
    if (page) {
      if (page.visibility !== 'preview' || page.reviewStatus !== 'approved') {
        if (routePath !== '/') return notFound()
        return new Response(designLanding(), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store' } })
      }
      const previewUser = await editorialPreviewUser(request.headers)
      if (!previewUser) {
        if (routePath !== '/') return notFound()
        return new Response(designLanding(), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store' } })
      }
      const legacyHtml = await renderLegacyManagedPage(page)
      const managedHtml = await renderApprovedContentIndex(payload, await renderPublishedPrimaryNavigation(payload, legacyHtml ?? renderManagedPreview(page), routePath), routePath, pageNumber, previewUser)
      return new Response(managedHtml, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Robots-Tag': 'noindex, nofollow',
          'Cache-Control': 'private, no-store',
        },
      })
    }
  } catch (error) {
    console.error('CMS route lookup failed.', error)
    return new Response('Service temporarily unavailable', {
      status: 503,
      headers: { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store' },
    })
  }

  return notFound()
}

// A neutral entry point contains no draft content or unverified service claims.
function designLanding() {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>بهسان | محیط خصوصی</title><link rel="stylesheet" href="/assets/style.css"></head><body class="home"><a class="skip" href="#main">رفتن به محتوا</a><header><div class="wrap nav"><a class="brand" href="/"><img alt="بهسان" class="brand-logo" src="/assets/behsan-logo.webp" width="232" height="79"></a><a class="btn" href="/admin/login">ورود به مدیریت</a></div></header><main id="main"><section class="hero"><img src="/assets/hero.webp" alt=""><div class="wrap hero-copy"><small>محیط خصوصی بهسان</small><h1>سلامت، آموزش و مراقبت آگاهانه</h1><p>برای مشاهده پیش‌نمایش بخش‌های در حال آماده‌سازی وارد حساب مدیریتی شوید.</p><a class="btn" href="/draft-preview/">پیش‌نمایش صفحه اصلی</a></div></section></main><footer><p class="notice">اطلاعات خدمات و محتوای پزشکی نیازمند تأیید هستند.</p></footer></body></html>`
}
