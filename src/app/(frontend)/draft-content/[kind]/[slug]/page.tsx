import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { PlainTextContent } from '@/components/PlainTextContent'
import { StructuredVisuals } from '@/components/StructuredVisuals'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'پیش‌نمایش خصوصی محتوا', robots: { index: false, follow: false } }

export default async function DraftContent({ params }: { params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params
  if (!['article', 'news'].includes(kind) || !/^[A-Za-z0-9_-]+$/.test(slug)) notFound()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: new Headers(await headers()) })
  if (!user || user.collection !== 'users') notFound()
  const collection = kind === 'article' ? 'scientificArticles' : 'medicalNews'
  const result = await payload.find({ collection, where: { slug: { equals: slug } }, draft: true, depth: 0, limit: 1, overrideAccess: false, user })
  const item = result.docs[0]
  if (!item) notFound()
  return <main className="shell"><aside className="preview-banner" role="note">پیش‌نمایش خصوصی پیش‌نویس · {item.reviewStatus}</aside>
    <article className="content"><h1>{item.title}</h1><p>{item.summary}</p><PlainTextContent text={item.body} />
      <StructuredVisuals payload={payload} values={item.visuals} />
    </article></main>
}
