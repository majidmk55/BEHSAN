import type { EditorialUser } from '../utils/editorial-preview'
import type { Payload } from 'payload'
import Link from 'next/link'
import { entityIds, rankSemanticLinks } from '../utils/semantic-links'

export async function RelatedContent({ payload, entities, current, user }: { payload: Payload; entities: unknown; current: string; user: EditorialUser }) {
  const ids = entityIds(entities)
  if (!ids.length) return null
  const reviewed = await payload.find({ collection: 'medicalEntities', where: { and: [{ id: { in: ids } }, { entityStatus: { equals: 'reviewed' } }] }, limit: ids.length, overrideAccess: true, depth: 0 })
  const shared = reviewed.docs.filter(entity => entity.entityStatus === 'reviewed').map(entity => entity.id)
  if (!shared.length) return null
  const candidates: Parameters<typeof rankSemanticLinks>[0] = []
  for (const collection of ['pages', 'scientificArticles', 'medicalNews'] as const) {
    const result = await payload.find({ collection, where: { and: [{ entities: { in: shared } }, { reviewStatus: { equals: 'approved' } }, { visibility: { equals: 'preview' } }] }, limit: 30, sort: 'id', overrideAccess: false, depth: 1, user })
    for (const item of result.docs) candidates.push({ collection, item })
  }
  const links = rankSemanticLinks(candidates, shared, current)
  if (!links.length) return null
  return <section aria-labelledby="related-content"><h2 id="related-content">مطالب مرتبط</h2><ul>{links.map((link) => <li key={link.href}><Link href={link.href}>{link.title}</Link></li>)}</ul></section>
}
