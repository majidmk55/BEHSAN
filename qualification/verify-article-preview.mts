import 'dotenv/config'
import path from 'node:path'
import { writeFile } from 'node:fs/promises'
import { getPayload } from 'payload'
import config from '../src/payload.config.ts'

const origin = process.env.BEHSAN_LOCAL_ORIGIN || 'http://127.0.0.1:3100'
const evidencePath = path.resolve('../evidence/v65/article-preview-qualification.json')
const payload = await getPayload({ config: await config })
const initialMedia = await payload.find({ collection: 'media', limit: 1, overrideAccess: true })
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const password = `V65-article-${Math.random().toString(36).slice(2)}-Aa9!`
const emails = {
  author: `article-author-${suffix}@example.invalid`,
  reviewer: `article-reviewer-${suffix}@example.invalid`,
  editor: `article-editor-${suffix}@example.invalid`,
}
const created: { users: number[]; evidence?: number; article?: number; review?: number } = { users: [] }
const checks: Record<string, unknown> = {}
let passed = false

try {
  const [author, reviewer, editor] = await Promise.all((['author', 'reviewer', 'editor'] as const).map(async (role) => {
    const user = await payload.create({
      collection: 'users', overrideAccess: true,
      data: { email: emails[role], password, role, ...(role === 'reviewer' ? { clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } : {}) },
    })
    created.users.push(user.id)
    return user
  }))
  const source = await payload.create({
    collection: 'researchEvidence', user: editor,
    data: {
      title: 'Synthetic article preview source', sourceType: 'peer_reviewed_study',
      sourceUrl: 'https://example.invalid/synthetic-source', evidenceStatus: 'unverified',
      citation: 'Synthetic local-only citation fixture.',
    },
  })
  created.evidence = source.id
  const slug = `v65-article-${suffix}`
  const article = await payload.create({
    collection: 'scientificArticles', draft: true, user: author,
    data: {
      title: 'Synthetic article preview qualification', slug,
      summary: 'Synthetic local-only preview summary.',
      body: 'Synthetic local-only body. Not medical advice.',
      sources: [source.id], reviewStatus: 'in_review', visibility: 'draft',
      claims: [{ claimId: 'synthetic-claim', evidenceId: 'synthetic-evidence', statement: 'Synthetic fixture only', source: source.id, stance: 'supports' }],
    },
  })
  created.article = article.id
  const draftResponse = await fetch(`${origin}/articles/${slug}`)
  checks.draftStatus = draftResponse.status
  const deniedApproval = await payload.update({
    collection: 'scientificArticles', id: article.id, draft: true, user: reviewer,
    data: { reviewStatus: 'approved', visibility: 'preview' },
  }).then(() => false).catch(() => true)
  checks.unverifiedSourceApprovalDenied = deniedApproval

  await payload.update({
    collection: 'researchEvidence', id: source.id, user: reviewer,
    data: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active', verificationNotes: 'Synthetic source fixture verified.' },
  })
  const review = await payload.create({
    collection: 'contentReviews', user: reviewer,
    data: {
      scientificArticle: article.id, actor: reviewer.id, action: 'approved',
      summary: 'Synthetic local review for the article route qualification.',
    },
  })
  created.review = review.id

  const approvedResponse = await fetch(`${origin}/articles/${slug}`)
  const approvedHTML = await approvedResponse.text()
  const previewListAfterApproval = await (await fetch(`${origin}/preview`)).text()
  checks.approvedStatus = approvedResponse.status
  checks.approvedNoindex = /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(approvedHTML)
  checks.articleRendered = approvedHTML.includes(article.title) && approvedHTML.includes(article.body)
  checks.verifiedCitationRendered = approvedHTML.includes(source.title) && approvedHTML.includes(source.sourceUrl)
  checks.previewListContainsArticle = previewListAfterApproval.includes(`/articles/${slug}`)

  await payload.update({
    collection: 'researchEvidence', id: source.id, user: editor,
    data: { title: 'Synthetic source materially edited after approval' },
  })
  const afterSourceEdit = await fetch(`${origin}/articles/${slug}`)
  const previewListAfterSourceEdit = await (await fetch(`${origin}/preview`)).text()
  const storedArticle = await payload.findByID({ collection: 'scientificArticles', id: article.id, overrideAccess: true })
  checks.statusAfterEvidenceEdit = storedArticle.reviewStatus
  checks.articleStatusAfterEvidenceEdit = afterSourceEdit.status
  checks.previewListRemovesInvalidatedArticle = !previewListAfterSourceEdit.includes(`/articles/${slug}`)
  passed = checks.draftStatus === 404 && deniedApproval && checks.approvedStatus === 200 && checks.approvedNoindex === true &&
    checks.articleRendered === true && checks.verifiedCitationRendered === true && checks.previewListContainsArticle === true &&
    checks.statusAfterEvidenceEdit === 'in_review' && checks.articleStatusAfterEvidenceEdit === 404 && checks.previewListRemovesInvalidatedArticle === true
} catch (error) {
  checks.error = error instanceof Error ? { name: error.name, message: error.message } : String(error)
} finally {
  if (created.review !== undefined) await payload.delete({ collection: 'contentReviews', id: created.review, overrideAccess: true })
  if (created.article !== undefined) await payload.delete({ collection: 'scientificArticles', id: created.article, overrideAccess: true })
  if (created.evidence !== undefined) await payload.delete({ collection: 'researchEvidence', id: created.evidence, overrideAccess: true })
  for (const id of created.users) await payload.delete({ collection: 'users', id, overrideAccess: true })
  const remainingMedia = await payload.find({ collection: 'media', limit: 50, overrideAccess: true })
  const cleanup = {
    mediaRecordsAtStart: initialMedia.totalDocs,
    mediaRecordsRemaining: remainingMedia.totalDocs,
    mediaRecords: remainingMedia.docs.map((media) => ({ id: media.id, filename: media.filename, alt: media.alt, rightsStatus: media.rightsStatus })),
    diagnosticUsers: (await payload.find({ collection: 'users', where: { email: { in: Object.values(emails) } }, limit: 10, overrideAccess: true })).totalDocs,
  }
  checks.cleanup = cleanup
  passed = passed && cleanup.diagnosticUsers === 0 && cleanup.mediaRecordsRemaining === cleanup.mediaRecordsAtStart
  await payload.destroy()
}

const result = { candidate: origin, checkedAt: new Date().toISOString(), checks, passed }
await writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
console.log(JSON.stringify(result, null, 2))
if (!passed) process.exitCode = 1
