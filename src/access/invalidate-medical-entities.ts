import type { PayloadRequest, Where } from 'payload'

export async function invalidateMedicalEntities(req: PayloadRequest, dependency: 'source' | 'entity', id: number | string) {
  const dependencyFilter: Where = dependency === 'source'
    ? { or: [{ sources: { equals: id } }, { 'relationships.evidence': { equals: id } }] }
    : { 'relationships.target': { equals: id } }
  while (true) {
    const matches = await req.payload.find({ collection: 'medicalEntities', where: { and: [{ entityStatus: { equals: 'reviewed' } }, dependencyFilter] }, limit: 100, draft: false, overrideAccess: true, req })
    if (!matches.docs.length) return
    for (const entity of matches.docs) {
      await req.payload.update({ collection: 'medicalEntities', id: entity.id, draft: false, overrideAccess: true, req, data: {
        entityStatus: 'draft', reviewNotes: 'منبع یا موجودیت مرتبط از تأیید خارج شده است؛ بازبینی مجدد لازم است.',
      } })
    }
  }
}

