import { editorialPreviewUser } from '@/utils/editorial-preview'
import { configuredHttpsOrigin, canonicalUrl, serializeStructuredData } from '@/utils/seo-policy'
import { cache } from 'react'
import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { isLegacySource, legacyRoute } from '@/legacy/spec'
import { publicRoutePath } from '@/utils/route-path'

export const dynamic = 'force-dynamic'

const loadPreviewPage = cache(async (slug: string) => {
  const user = await editorialPreviewUser()
  if (!user) return null
  const payload = await getPayload({ config: await config })
  const result = await payload.find({
    collection: 'pages',
    where: { and: [{ slug: { equals: slug } }, { visibility: { equals: 'preview' } }, { reviewStatus: { equals: 'approved' } }] },
    limit: 1,
    overrideAccess: false,
    user,
  })
  return result.docs[0] ?? null
})



export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const page = await loadPreviewPage(slug)
  const title = page?.seoTitle || page?.title || 'صفحه پیدا نشد'
  const description = page?.seoDescription || 'پیش‌نمایش خصوصی محتوای بهسان.'
  const origin = configuredHttpsOrigin(process.env.BEHSAN_PUBLIC_ORIGIN)
  const canonical = page ? canonicalUrl(origin, page.canonicalPath) ?? canonicalUrl(origin, `/pages/${slug}`) : undefined
  return {
    title,
    description,
    robots: { index: false, follow: false },
    ...(canonical ? { alternates: { canonical } } : {}),
    openGraph: { title, description, locale: 'fa_IR', type: 'article', ...(canonical ? { url: canonical } : {}) },
  }
}

export default async function PublicPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = await loadPreviewPage(slug)
  if (!page) notFound()
  const spec = legacyRoute(page.routePath)
  if (isLegacySource(page.sourcePath) && spec?.sourcePath === page.sourcePath && spec.sha256 === page.sourceSha256) redirect(publicRoutePath(spec.routePath))
  const origin = configuredHttpsOrigin(process.env.BEHSAN_PUBLIC_ORIGIN)
  const canonical = canonicalUrl(origin, page.canonicalPath) ?? canonicalUrl(origin, `/pages/${slug}`)
  const structured = serializeStructuredData({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: page.seoTitle || page.title,
    description: page.seoDescription || 'پیش‌نمایش خصوصی محتوای بهسان.',
    inLanguage: 'fa',
    ...(canonical ? { url: canonical } : {}),
  })
  return (
    <main className="shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structured }} />
      <header className="header"><Link href="/">بهسان</Link><span>پیش‌نمایش خصوصی</span></header>
      <article className="content"><h1>{page.title}</h1><p className="body">{page.body}</p></article>
      <footer className="footer">این صفحه در محیط محلی noindex قرار دارد.</footer>
    </main>
  )
}
