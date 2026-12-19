import type { PayloadRequest } from 'payload'

type ReviewDocument = { id: number; reviewStatus?: string | null; visibility?: string | null }
type Change = {
  doc: ReviewDocument
  previousDoc: ReviewDocument
  operation: string
  context: Record<string, unknown>
  req: PayloadRequest
}

export async function withdrawApprovedVersion(
  collection: 'pages' | 'scientificArticles' | 'medicalNews',
  { doc, previousDoc, operation, context, req }: Change,
): Promise<void> {
  if (context.withdrawingApprovedVersion || operation !== 'update' || previousDoc?.reviewStatus !== 'approved' || doc.reviewStatus === 'approved') return
  await req.payload.update({
    collection,
    id: doc.id,
    draft: false,
    overrideAccess: true,
    req,
    context: { ...context, withdrawingApprovedVersion: true },
    data: { reviewStatus: doc.reviewStatus === 'needs_revision' ? 'needs_revision' : 'in_review', visibility: 'draft' },
  })
}
