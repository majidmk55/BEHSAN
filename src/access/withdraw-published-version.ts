import type { PayloadRequest } from 'payload'

type Change = {
  doc: { id: number; status?: string | null; entityStatus?: string | null; visualStatus?: string | null }
  previousDoc: { status?: string | null; entityStatus?: string | null; visualStatus?: string | null }
  operation: string
  context: Record<string, unknown>
  req: PayloadRequest
}

export async function withdrawPublishedVersion(collection: 'navigationMenus' | 'taxonomies' | 'medicalEntities' | 'structuredVisuals', change: Change): Promise<void> {
  const { doc, previousDoc, operation, context, req } = change
  const field = collection === 'medicalEntities' ? 'entityStatus' : collection === 'structuredVisuals' ? 'visualStatus' : 'status'
  const activeStatus = field === 'status' ? 'published' : 'reviewed'
  if (context.withdrawingPublishedVersion || operation !== 'update' || previousDoc?.[field] !== activeStatus || doc[field] === activeStatus) return
  await req.payload.update({
    collection, id: doc.id, draft: false, overrideAccess: true, req,
    context: { ...context, withdrawingPublishedVersion: true },
    data: { [field]: 'draft' },
  })
}
