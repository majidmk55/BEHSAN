import type { PayloadRequest } from 'payload'

export async function requireReviewedVisuals(req: PayloadRequest, values: unknown) {
  if (!Array.isArray(values) || !values.length) return
  const ids = [...new Set(values.map((value) => typeof value === 'object' && value !== null ? value.id : value))]
  const found = await req.payload.find({ collection: 'structuredVisuals', where: { id: { in: ids } }, limit: ids.length, overrideAccess: true, req })
  if (found.docs.length !== ids.length || found.docs.some((visual) => visual.visualStatus !== 'reviewed')) throw new Error('عناصر بصری باید پیش از تأیید محتوا بررسی شوند.')
}

export async function withdrawVisualContent(req: PayloadRequest, id: number | string) {
  for (const collection of ['scientificArticles', 'medicalNews'] as const) {
    while (true) {
      const found = await req.payload.find({ collection, where: { and: [{ visuals: { equals: id } }, { reviewStatus: { equals: 'approved' } }] }, limit: 100, overrideAccess: true, req })
      if (!found.docs.length) break
      for (const item of found.docs) await req.payload.update({ collection, id: item.id, draft: false, overrideAccess: true, req, data: {
        reviewStatus: 'in_review', visibility: 'draft', reviewNotes: 'عنصر بصری مرتبط نیازمند بازبینی مجدد است.',
      } })
    }
  }
}

export async function invalidateVisualSource(req: PayloadRequest, id: number | string) {
  while (true) {
    const found = await req.payload.find({ collection: 'structuredVisuals', where: { and: [{ source: { equals: id } }, { visualStatus: { equals: 'reviewed' } }] }, limit: 100, overrideAccess: true, req })
    if (!found.docs.length) return
    for (const visual of found.docs) await req.payload.update({ collection: 'structuredVisuals', id: visual.id, draft: false, overrideAccess: true, req, data: { visualStatus: 'draft', reviewNotes: 'منبع نیازمند بازبینی مجدد است.' } })
  }
}
