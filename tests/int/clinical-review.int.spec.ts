import { describe, expect, it } from 'vitest'
import { requireClinicalReviewer } from '../../src/access/clinical-review'

describe('clinical review authorization', () => {
  const request = (reviewer: object) => ({
    user: { id: 1 }, payload: { findByID: async () => reviewer },
  }) as never
  it('requires an authorized reviewer and a credential reference', async () => {
    await expect(requireClinicalReviewer(request({ role: 'reviewer', clinicalReviewAuthorized: false }))).rejects.toThrow()
    await expect(requireClinicalReviewer(request({ role: 'reviewer', clinicalReviewAuthorized: true }))).rejects.toThrow()
    await expect(requireClinicalReviewer(request({ role: 'author', clinicalReviewAuthorized: true, clinicalCredentialReference: 'QA' }))).rejects.toThrow()
    await expect(requireClinicalReviewer(request({ role: 'reviewer', clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA' }))).resolves.toBeUndefined()
  })
})
