import { describe, expect, it, vi } from 'vitest'
import { ResearchEvidence } from '../../src/collections/ResearchEvidence'

vi.mock('../../src/access/invalidate-medical-entities', () => ({ invalidateMedicalEntities: vi.fn() }))
vi.mock('../../src/access/reviewed-visuals', () => ({ invalidateVisualSource: vi.fn() }))

describe('evidence invalidation', () => {
  it('withdraws every dependent item across multiple changing pages', async () => {
    const records = {
      scientificArticles: Array.from({ length: 205 }, (_, i) => ({ id: i + 1, sources: [7], approved: true })),
      medicalNews: Array.from({ length: 105 }, (_, i) => ({ id: i + 1, sources: [7], approved: true })),
    }
    const payload = {
      find: async ({ collection, page, limit }: { collection: keyof typeof records; page: number; limit: number }) => {
        const approved = records[collection].filter((item) => item.approved)
        return { docs: approved.slice((page - 1) * limit, page * limit), hasNextPage: page * limit < approved.length }
      },
      update: async ({ collection, id }: { collection: keyof typeof records; id: number }) => {
        records[collection].find((item) => item.id === id)!.approved = false
      },
    }
    const hook = ResearchEvidence.hooks!.afterChange![0]
    await hook({ doc: { id: 7, evidenceStatus: 'rejected' }, previousDoc: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active' }, req: { payload } } as never)
    expect(records.scientificArticles.filter((item) => item.approved)).toHaveLength(0)
    expect(records.medicalNews.filter((item) => item.approved)).toHaveLength(0)
  })
})
