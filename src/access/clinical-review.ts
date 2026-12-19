import type { PayloadRequest } from 'payload'

export async function requireClinicalReviewer(req: PayloadRequest) {
  if (!req.user) throw new Error('بازبین پزشکی احراز صلاحیت‌شده لازم است.')
  const reviewer = await req.payload.findByID({ collection: 'users', id: req.user.id, overrideAccess: true, req })
  if (!['administrator', 'reviewer'].includes(reviewer.role) || !reviewer.clinicalReviewAuthorized || !reviewer.clinicalCredentialReference?.trim()) {
    throw new Error('صلاحیت بازبین پزشکی باید توسط مدیر ثبت و احراز شده باشد.')
  }
}
