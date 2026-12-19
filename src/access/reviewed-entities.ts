import type { PayloadRequest } from 'payload'

export async function requireReviewedEntities(req: PayloadRequest, values: unknown) {
  if (!Array.isArray(values) || !values.length) return
  const ids = [...new Set(values.map((value) => typeof value === 'object' && value !== null ? value.id : value))]
  const found = await req.payload.find({ collection: 'medicalEntities', where: { id: { in: ids } }, limit: ids.length, overrideAccess: true, req })
  if (found.docs.length !== ids.length || found.docs.some((entity) => entity.entityStatus !== 'reviewed')) {
    throw new Error('موجودیت‌های مرتبط باید پیش از تأیید محتوا بررسی شوند.')
  }
}

export async function withdrawEntityContent(req: PayloadRequest, id: number | string) {
  for (const collection of ['pages', 'scientificArticles', 'medicalNews'] as const) {
    while (true) {
      const found = await req.payload.find({ collection, where: { and: [{ entities: { equals: id } }, { reviewStatus: { equals: 'approved' } }] }, limit: 100, overrideAccess: true, req })
      if (!found.docs.length) break
      for (const item of found.docs) await req.payload.update({ collection, id: item.id, draft: false, overrideAccess: true, req, data: {
        reviewStatus: 'in_review', visibility: 'draft', reviewNotes: 'موجودیت مرتبط از بررسی خارج شده است؛ بازبینی مجدد لازم است.',
      } })
    }
  }
}
