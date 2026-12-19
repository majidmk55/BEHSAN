import type { EditorialUser } from './editorial-preview'
import { isDisplayableEvidence } from './evidence-policy'
import type { Payload, Where } from 'payload'
import type { ResearchEvidence } from '../payload-types'

const indexes: Record<string, 'scientificArticles' | 'medicalNews'> = {
  '/learn/science/': 'scientificArticles',
  '/learn/medical-news/': 'medicalNews',
  '/learn/drug-news/': 'medicalNews',
  '/learn/news-drugs/': 'medicalNews',
  '/learn/science-news/': 'medicalNews',
}
const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

export async function renderApprovedContentIndex(payload: Payload, html: string, route: string, pageNumber = 1, user?: EditorialUser | null) {
  if (!user || !Object.hasOwn(indexes, route)) return html
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) throw new Error('Invalid page number.')
  if (route === '/learn/science-news/') return html
  const collection = indexes[route]
  try {
    const filters: Where[] = [{ reviewStatus: { equals: 'approved' } }, { visibility: { equals: 'preview' } }]
    const category: Where | undefined = (route === '/learn/drug-news/' || route === '/learn/news-drugs/') ? { newsType: { equals: 'pharmaceutical' } } : route === '/learn/medical-news/' ? { newsType: { not_equals: 'pharmaceutical' } } : undefined
    const result = await payload.find({ collection, where: { and: [...filters, ...(category ? [category] : [])] }, limit: 20, page: pageNumber, sort: ['-updatedAt', 'id'], depth: 0, overrideAccess: false, ...(user ? { user } : {}) })
    const sourceID = (value: unknown): number | undefined => {
      const id = typeof value === 'object' && value !== null && 'id' in value ? value.id : value
      return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : undefined
    }
    const eligible = result.docs.filter((item) => {
      if (!item || item.visibility !== 'preview' || item.reviewStatus !== 'approved' || typeof item.slug !== 'string' || typeof item.title !== 'string' || !item.title.trim() || typeof item.summary !== 'string' || !item.summary.trim() || !/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(item.slug) || !Array.isArray(item.sources) || !item.sources.length || [...item.sources].some((source) => sourceID(source) === undefined)) return false
      if ((route === '/learn/drug-news/' || route === '/learn/news-drugs/') && (!('newsType' in item) || item.newsType !== 'pharmaceutical')) return false
      if (route === '/learn/medical-news/' && (!('newsType' in item) || item.newsType === 'pharmaceutical')) return false
      return true
    })
    // Evidence has a stricter read ACL. Resolve only referenced IDs from eligible
    // records on the server; do not broaden access to content or trust stale objects.
    const idsFor = (item: (typeof eligible)[number]) => item.sources.map(sourceID).filter((id): id is number => id !== undefined)
    const ids = [...new Set(eligible.flatMap(idsFor))]
    const verified = new Map<number, ResearchEvidence>()
    if (ids.length) {
      const evidence = await payload.find({ collection: 'researchEvidence', where: { id: { in: ids } }, depth: 0, limit: ids.length, overrideAccess: true })
      for (const source of evidence.docs) if (ids.includes(source.id) && isDisplayableEvidence(source)) verified.set(source.id, source)
    }
    const items = eligible.filter((item) => idsFor(item).every((id) => verified.has(id)))
    const prefix = collection === 'scientificArticles' ? '/articles/' : '/news/'
    const cards = items.map((item) => `<article><h3><a href="${prefix}${escape(item.slug)}">${escape(item.title)}</a></h3><p>${escape(item.summary)}</p></article>`).join('')
    const pagination = `<nav aria-label="صفحه‌بندی مطالب">${pageNumber > 1 ? `<a href="${route}?page=${pageNumber - 1}">صفحه قبل</a>` : ''} ${result.hasNextPage ? `<a href="${route}?page=${pageNumber + 1}">صفحه بعد</a>` : ''}</nav>`
    const section = `<section class="wrap catalog" aria-labelledby="approved-content-index"><h2 id="approved-content-index">مطالب بررسی‌شده</h2><div class="cards">${cards || '<p>در این صفحه مطلب تأییدشده‌ای موجود نیست.</p>'}</div>${pagination}</section>`
    const catalog = /<section\b[^>]*class="[^"]*\bcatalog\b[^"]*"[^>]*>[\s\S]*?<\/section>/i
    let rendered = catalog.test(html) ? html.replace(catalog, () => section) : html.replace(/<\/main>/i, () => `${section}</main>`)
    const sources = new Map<number, { title: string; url: string }>()
    for (const item of items) for (const id of idsFor(item)) {
      const source = verified.get(id)
      if (source && typeof source.title === 'string' && source.title.trim()) sources.set(id, { title: source.title, url: source.sourceUrl })
    }
    const sourcePanel = /<section\b[^>]*class="[^"]*\bsource-panel\b[^"]*"[^>]*>[\s\S]*?<\/section>/i
    if (sourcePanel.test(rendered)) {
      const links = [...sources.values()].map((source) => `<li><a href="${escape(source.url)}" rel="noopener noreferrer">${escape(source.title)}</a></li>`).join('')
      rendered = rendered.replace(sourcePanel, () => `<section class="wrap source-panel"><h2>منابع مطالب این صفحه</h2><ul>${links || '<li>منبع تأییدشده‌ای در این صفحه موجود نیست.</li>'}</ul></section>`)
    }
    return rendered
  } catch (error) {
    console.error('Approved content index lookup failed.', error)
    throw error
  }
}
