import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

const isolated = /^postgres(?:ql)?:\/\/[^/]+\/behsan_entityqa_[a-z0-9_]+$/.test(process.env.DATABASE_URL || '')

describe.skipIf(!isolated)('clinical review workflow in isolated QA database', () => {
  it('rejects an unqualified reviewer and accepts an attested reviewer', async () => {
    const payload = await getPayload({ config })
    const suffix = randomUUID()
    const ids: number[] = []
    let sourceID: number | undefined
    let articleID: number | undefined
    try {
      const reviewer = await payload.create({ collection: 'users', overrideAccess: true, data: {
        email: `clinical-qa-${suffix}@example.invalid`, password: `QA-${suffix}-Aa9!`, role: 'reviewer',
      } })
      ids.push(reviewer.id)
      const source = await payload.create({ collection: 'researchEvidence', user: reviewer, overrideAccess: false, data: {
        title: 'Synthetic clinical QA source', sourceType: 'other', sourceUrl: 'https://example.invalid/clinical-qa',
        evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active',
      } })
      sourceID = source.id
      const article = await payload.create({ collection: 'scientificArticles', draft: true, overrideAccess: true, data: {
        title: 'Synthetic clinical QA', slug: `clinical-qa-${suffix}`, summary: 'Synthetic', body: 'Synthetic',
        sources: [source.id], claims: [{ claimId: 'C1', evidenceId: 'E1', statement: 'Synthetic', source: source.id, stance: 'supports' }],
      } })
      articleID = article.id
      const approval = () => payload.update({ collection: 'scientificArticles', id: article.id, user: reviewer, overrideAccess: false,
        draft: false, data: { reviewStatus: 'approved', visibility: 'preview' } })
      await expect(approval()).rejects.toThrow('صلاحیت بازبین پزشکی')
      await payload.update({ collection: 'users', id: reviewer.id, overrideAccess: true, data: {
        clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY',
      } })
      expect((await approval()).reviewStatus).toBe('approved')
      await payload.update({ collection: 'users', id: reviewer.id, overrideAccess: true, data: { clinicalReviewAuthorized: false } })
      const withdrawn = await payload.findByID({ collection: 'scientificArticles', id: article.id, overrideAccess: true })
      expect(withdrawn.reviewStatus).toBe('in_review')
      expect(withdrawn.visibility).toBe('draft')
    } finally {
      if (articleID !== undefined) await payload.delete({ collection: 'scientificArticles', id: articleID, overrideAccess: true })
      if (sourceID !== undefined) await payload.delete({ collection: 'researchEvidence', id: sourceID, overrideAccess: true })
      for (const id of ids) await payload.delete({ collection: 'users', id, overrideAccess: true })
      await payload.destroy()
    }
  }, 30000)
})
