import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { getPayload } from 'payload'
import config from '../src/payload.config'

const db = new URL(process.env.DATABASE_URL || '')
const origin = new URL(process.env.BEHSAN_LOCAL_ORIGIN || '')
assert.equal(db.hostname, '127.0.0.1')
assert.equal(db.username, 'behsan_qa_runner')
assert.match(db.pathname, /^\/behsan_qa_[a-f0-9]{12}$/)
assert.equal(db.pathname, '/' + process.env.BEHSAN_QA_DB)
assert.equal(origin.hostname, '127.0.0.1')
const payload = await getPayload({ config: await config })
const checks: Record<string, boolean> = {}
const check = (name: string, value: boolean) => { checks[name] = value; assert.ok(value, name) }
const tag = randomBytes(6).toString('hex')
const password = randomBytes(24).toString('base64url') + 'Aa9!'
const cookies: Record<string, string> = {}
let passed = false
try {
  const users: Record<string, Awaited<ReturnType<typeof payload.create>>> = {}
  for (const role of ['author', 'reviewer', 'editor'] as const) {
    const email = role + '-' + tag + '@example.invalid'
    const user = await payload.create({ collection: 'users', overrideAccess: true, data: {
      email, password, role,
      ...(role === 'reviewer' ? { clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } : {}),
    } })
    users[role] = user
    const response = await fetch(origin + '/api/users/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin.origin },
      body: JSON.stringify({ email, password }),
    })
    cookies[role] = response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
    check(role + '-login', response.ok && Boolean(cookies[role]))
  }
  const author = users.author, reviewer = users.reviewer, editor = users.editor
  const get = async (path: string, role?: string) => {
    const r = await fetch(origin + path, { headers: role ? { Cookie: cookies[role], Origin: origin.origin } : {} })
    return { status: r.status, body: await r.text() }
  }
  const source = await payload.create({ collection: 'researchEvidence', user: editor, overrideAccess: false, data: {
    title: 'Synthetic QA source ' + tag, sourceType: 'other', sourceUrl: 'https://example.invalid/qa/' + tag,
    evidenceStatus: 'unverified', citation: 'Synthetic test fixture only.',
  } })
  const results: Array<{ collection: 'scientificArticles' | 'medicalNews'; id: number; slug: string }> = []
  for (const collection of ['scientificArticles', 'medicalNews'] as const) {
    const slug = 'qa-' + collection.toLowerCase() + '-' + tag
    const doc = await payload.create({ collection, draft: true, user: author, overrideAccess: false, data: {
      title: 'Synthetic QA ' + collection, slug, summary: 'Synthetic QA summary', body: 'Synthetic fixture only.',
      sources: [source.id], reviewStatus: 'in_review', visibility: 'draft',
      ...(collection === 'medicalNews' ? { newsType: 'pharmaceutical' as const } : {}),
      claims: [{ claimId: 'qa-claim', evidenceId: 'qa-evidence', statement: 'Synthetic fixture', source: source.id, stance: 'supports' }],
    } })
    results.push({ collection, id: doc.id, slug })
    const denied = await payload.update({ collection, id: doc.id, draft: true, user: reviewer, overrideAccess: false,
      data: { reviewStatus: 'approved', visibility: 'preview' } }).then(() => false, () => true)
    check(collection + '-unverified-approval-denied', denied)
    const authorApproval = await payload.update({ collection, id: doc.id, draft: true, user: author, overrideAccess: false,
      data: { reviewStatus: 'approved', visibility: 'preview' } }).then(() => false, () => true)
    check(collection + '-author-approval-denied', authorApproval)
  }
  await payload.update({ collection: 'researchEvidence', id: source.id, user: reviewer, overrideAccess: false, data: {
    evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active', verificationNotes: 'Synthetic QA verification only.',
  } })
  for (const item of results) {
    await payload.create({ collection: 'contentReviews', user: reviewer, overrideAccess: false, data: {
      ...(item.collection === 'scientificArticles' ? { scientificArticle: item.id } : { medicalNews: item.id }),
      actor: reviewer.id, action: 'approved', summary: 'Synthetic QA review only.',
    } })
    const path = (item.collection === 'scientificArticles' ? '/articles/' : '/news/') + item.slug
    check(item.collection + '-anonymous-detail-denied', (await get(path)).status === 404)
    const detail = await get(path, 'reviewer')
    check(item.collection + '-staff-detail', detail.status === 200 && detail.body.includes('Synthetic fixture only.') && detail.body.includes('noindex'))
    const api = await get('/api/' + item.collection + '?where[slug][equals]=' + item.slug)
    check(item.collection + '-anonymous-api-denied', !api.body.includes('Synthetic QA ' + item.collection))
    const preview = await get('/preview', 'reviewer')
    check(item.collection + '-staff-preview-list', preview.status === 200 && preview.body.includes(path))
  }
  const library = await get('/library?kind=news&q=synthetic', 'reviewer')
  check('staff-library-search', library.status === 200 && library.body.includes(results[1].slug))
  check('anonymous-library-denied', (await get('/library')).status === 404)
  check('anonymous-preview-denied', (await get('/preview')).status === 404)
  await payload.update({ collection: 'researchEvidence', id: source.id, user: editor, overrideAccess: false,
    data: { title: 'Synthetic changed source ' + tag } })
  for (const item of results) {
    const stored = await payload.findByID({ collection: item.collection, id: item.id, draft: true, overrideAccess: true })
    const path = (item.collection === 'scientificArticles' ? '/articles/' : '/news/') + item.slug
    check(item.collection + '-source-change-invalidates', stored.reviewStatus === 'in_review')
    check(item.collection + '-withdrawn-detail-denied', (await get(path, 'reviewer')).status === 404)
  }
  passed = true
} catch (error) {
  console.error(error instanceof Error ? error.message : 'QA failure')
} finally {
  await payload.destroy()
  const result = { passed, checks, scope: 'isolated synthetic PostgreSQL and loopback HTTP' }
  await writeFile('evidence/cms-qualification.json', JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result))
  if (!passed) process.exitCode = 1
}
