import { config as loadEnv } from 'dotenv'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(database.protocol) || database.hostname !== '127.0.0.1' || database.port !== '5443' || !/^\/behsan_entityqa_[a-z0-9_]+$/.test(database.pathname)) {
  throw new Error('Entity qualification requires an isolated behsan_entityqa_ database.')
}
const { getPayload } = await import('payload')
const { default: config } = await import('../src/payload.config')
const payload = await getPayload({ config })
const suffix = randomUUID()
const checks: Record<string, boolean> = {}
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message) }
try {
  const editor = await payload.create({ collection: 'users', overrideAccess: true, data: { email: `editor-${suffix}@example.invalid`, password: `QA-${suffix}-Aa9!`, role: 'editor' } })
  const reviewer = await payload.create({ collection: 'users', overrideAccess: true, data: { email: `reviewer-${suffix}@example.invalid`, password: `QA-${suffix}-Aa9!`, role: 'reviewer', clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } })
  const source = await payload.create({ collection: 'researchEvidence', user: editor, overrideAccess: false, data: { title: 'Synthetic qualification evidence', sourceType: 'other', sourceUrl: 'https://example.invalid/evidence' } })
  const first = await payload.create({ collection: 'medicalEntities', user: editor, overrideAccess: false, data: { title: 'Synthetic A', stableId: `a-${suffix}`, entityType: 'education_topic', sources: [source.id] } })
  try { await payload.update({ collection: 'medicalEntities', id: first.id, user: editor, overrideAccess: false, data: { entityStatus: 'reviewed' } }) } catch { checks.editorCannotReview = true }
  try { await payload.update({ collection: 'medicalEntities', id: first.id, user: reviewer, overrideAccess: false, data: { entityStatus: 'reviewed' } }) } catch { checks.unverifiedSourceRejected = true }
  await payload.update({ collection: 'researchEvidence', id: source.id, user: reviewer, overrideAccess: false, data: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active' } })
  await payload.update({ collection: 'medicalEntities', id: first.id, user: reviewer, overrideAccess: false, draft: false, data: { entityStatus: 'reviewed' } })
  const second = await payload.create({ collection: 'medicalEntities', user: editor, overrideAccess: false, data: {
    title: 'Synthetic B', stableId: `b-${suffix}`, entityType: 'education_topic', sources: [source.id],
    relationships: [{ relationType: 'related_to', target: first.id, evidence: source.id }],
  } })
  await payload.update({ collection: 'medicalEntities', id: second.id, user: reviewer, overrideAccess: false, draft: false, data: { entityStatus: 'reviewed' } })
  const page = await payload.create({ collection: 'pages', user: editor, overrideAccess: false, data: { title: 'Synthetic page', slug: `qa-${suffix}`, routePath: `/qa-${suffix}/`, body: 'Synthetic qualification only', entities: [second.id] } })
  await payload.update({ collection: 'pages', id: page.id, user: reviewer, overrideAccess: false, draft: false, data: { reviewStatus: 'approved', visibility: 'preview' } })
  checks.reviewedRelationshipAndPage = true
  const visual = await payload.create({ collection: 'structuredVisuals', user: editor, overrideAccess: false, data: {
    title: 'Synthetic chart', kind: 'bar_chart', description: 'Synthetic qualification data', source: source.id,
    datasetId: 'qa', population: 'synthetic', period: 'test', units: 'count', limitations: 'synthetic', transformation: 'none',
    rows: [{ key: 'a', label: 'A', originalValue: 2 }, { key: 'b', label: 'B', originalValue: 4 }],
  } })
  try { await payload.update({ collection: 'structuredVisuals', id: visual.id, user: editor, overrideAccess: false, data: { visualStatus: 'reviewed' } }) } catch { checks.editorCannotReviewVisual = true }
  await payload.update({ collection: 'structuredVisuals', id: visual.id, user: reviewer, overrideAccess: false, draft: false, data: { visualStatus: 'reviewed' } })
  const article = await payload.create({ collection: 'scientificArticles', user: editor, overrideAccess: false, data: {
    title: 'Synthetic article', slug: `qa-article-${suffix}`, summary: 'Synthetic', body: 'Synthetic', sources: [source.id], visuals: [visual.id],
    claims: [{ claimId: 'synthetic-claim', evidenceId: 'synthetic-evidence', statement: 'Synthetic fixture only', source: source.id, stance: 'supports' }],
  } })
  await payload.update({ collection: 'scientificArticles', id: article.id, user: reviewer, overrideAccess: false, draft: false, data: { reviewStatus: 'approved', visibility: 'preview' } })
  checks.reviewedVisualAttached = true
  await payload.update({ collection: 'researchEvidence', id: source.id, user: reviewer, overrideAccess: false, data: { evidenceStatus: 'rejected' } })
  const a = await payload.findByID({ collection: 'medicalEntities', id: first.id, overrideAccess: true })
  const b = await payload.findByID({ collection: 'medicalEntities', id: second.id, overrideAccess: true })
  const p = await payload.findByID({ collection: 'pages', id: page.id, overrideAccess: true })
  checks.sourceRevokesEntities = a.entityStatus === 'draft' && b.entityStatus === 'draft'
  checks.entityRevokesPage = p.reviewStatus === 'in_review' && p.visibility === 'draft'
  const v = await payload.findByID({ collection: 'structuredVisuals', id: visual.id, overrideAccess: true })
  const articleAfter = await payload.findByID({ collection: 'scientificArticles', id: article.id, overrideAccess: true })
  checks.sourceRevokesVisualAndArticle = v.visualStatus === 'draft' && articleAfter.reviewStatus === 'in_review' && articleAfter.visibility === 'draft'
  assert(Object.values(checks).every(Boolean) && Object.keys(checks).length === 8, 'Entity qualification failed.')
} finally {
  await writeFile(path.resolve(process.cwd(), '..', 'evidence', 'v65', 'entity-qualification.json'), JSON.stringify({ checks, passed: Object.keys(checks).length === 8 && Object.values(checks).every(Boolean) }, null, 2))
  await payload.db.destroy?.()
}
