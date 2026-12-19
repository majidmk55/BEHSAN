import { editorialPreviewUser } from '@/utils/editorial-preview'
import { AnswerSummary } from '@/components/AnswerSummary'
import { configuredHttpsOrigin, canonicalUrl, serializeStructuredData } from '@/utils/seo-policy'
import { isDisplayableEvidence } from '@/utils/evidence-policy'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { PlainTextContent } from '@/components/PlainTextContent'
import { RelatedContent } from '@/components/RelatedContent'
import { StructuredVisuals } from '@/components/StructuredVisuals'

export const dynamic = 'force-dynamic'

const loadApprovedNews = cache(async (slug: string) => {
  const user = await editorialPreviewUser()
  if (!user) return null
  const payload = await getPayload({ config: await config })
  const result = await payload.find({
    collection: 'medicalNews',
    where: { and: [{ slug: { equals: slug } }, { reviewStatus: { equals: 'approved' } }, { visibility: { equals: 'preview' } }] },
    depth: 0,
    limit: 1,
    overrideAccess: false,
    user,
  })
  const item = result.docs[0]
  if (!item) return null
  const evidenceIDs = (item.sources ?? []).map((source) => typeof source === 'object' && source !== null ? source.id : source)
  if (evidenceIDs.length === 0) return null
  const sources = await payload.find({
    collection: 'researchEvidence',
    where: { and: [{ id: { in: evidenceIDs } }, { evidenceStatus: { equals: 'verified' } }] },
    depth: 0,
    limit: evidenceIDs.length,
    overrideAccess: true,
  })
  if (sources.docs.length !== evidenceIDs.length || !sources.docs.every(isDisplayableEvidence)) return null
  return { item, sources: sources.docs, user }
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const content = await loadApprovedNews(slug)
  const canonical = content ? canonicalUrl(configuredHttpsOrigin(process.env.BEHSAN_PUBLIC_ORIGIN), `/news/${slug}`) : undefined
  return {
    ...(canonical ? { alternates: { canonical } } : {}),
    title: content?.item.title || 'خبر پیدا نشد',
    description: content?.item.summary || 'پیش‌نمایش خصوصی خبر پزشکی بهسان.',
    robots: { index: false, follow: false },
    openGraph: {
      title: content?.item.title || 'خبر پیدا نشد',
      description: content?.item.summary || 'پیش‌نمایش خصوصی خبر پزشکی بهسان.',
      locale: 'fa_IR',
      type: 'article',
    },
  }
}

export default async function MedicalNewsPreview({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const content = await loadApprovedNews(slug)
  if (!content) notFound()
  const payload = await getPayload({ config: await config })

  const structured = serializeStructuredData({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: content.item.title,
    description: content.item.summary,
    inLanguage: 'fa',
    ...(content.item.publishedAt ? { datePublished: content.item.publishedAt } : {}),
    citation: content.sources.map((source) => ({
      '@type': 'CreativeWork',
      name: source.title,
      url: source.sourceUrl,
      ...(source.doi ? { identifier: source.doi } : {}),
    })),
  })

  return (
    <main className="shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structured }} />
      <header className="header"><Link href="/">بهسان</Link><span>پیش‌نمایش خصوصی</span></header>
      <article className="content">
        <p className="eyebrow">خبر پزشکی · پیش‌نمایش خصوصی</p>
        <h1>{content.item.title}</h1>
        <AnswerSummary summary={content.item.summary} />
        <PlainTextContent text={content.item.body} />
        <StructuredVisuals payload={payload} values={content.item.visuals} />
        <section aria-labelledby="verified-sources">
          <h2 id="verified-sources">منابع راستی‌آزمایی‌شده</h2>
          <ul>{content.sources.map((source) => (
            <li key={source.id}>
              <a href={source.sourceUrl} target="_blank" rel="noreferrer noopener">{source.title}</a>
              {source.doi ? <span> · DOI: {source.doi}</span> : null}
              {source.citation ? <p>{source.citation}</p> : null}
              {source.limitations ? <p>محدودیت‌ها: {source.limitations}</p> : null}
            </li>
          ))}</ul>
        </section>
        <RelatedContent user={content.user} payload={payload} entities={content.item.entities} current={`/news/${slug}`} />
      </article>
      <footer className="footer">این صفحه در پیش‌نمایش محلی noindex قرار دارد و برای انتشار عمومی آماده نیست.</footer>
    </main>
  )
}
