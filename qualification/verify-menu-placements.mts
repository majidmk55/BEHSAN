import { config as loadEnv } from 'dotenv'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
const origin = new URL(process.env.BEHSAN_LOCAL_ORIGIN || '')
if (database.hostname !== '127.0.0.1' || database.port !== '5443' || !/^\/behsan_entityqa_[a-z0-9_]+$/.test(database.pathname) || origin.origin !== 'http://127.0.0.1:3106') throw new Error('Isolated QA database and origin required.')
const { getPayload } = await import('payload')
const { default: config } = await import('../src/payload.config')
const payload = await getPayload({ config })
const suffix = randomUUID()
const checks: Record<string, boolean> = {}
try {
  const editor = await payload.create({ collection: 'users', overrideAccess: true, data: { email: `editor-${suffix}@example.invalid`, password: `QA-${suffix}-Aa9!`, role: 'editor' } })
  const reviewer = await payload.create({ collection: 'users', overrideAccess: true, data: { email: `reviewer-${suffix}@example.invalid`, password: `QA-${suffix}-Aa9!`, role: 'reviewer', clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } })
  for (const placement of ['footer', 'utility'] as const) {
    const menu = await payload.create({ collection: 'navigationMenus', user: editor, overrideAccess: false, data: { title: `QA ${placement}`, slug: `${placement}-${suffix}`, placement } })
    const item = await payload.create({ collection: 'navigationMenuItems', user: editor, overrideAccess: false, data: { menu: menu.id, label: `QA ${placement} & link`, routePath: '/about/', sortOrder: 1 } })
    await payload.update({ collection: 'navigationMenus', id: menu.id, user: reviewer, overrideAccess: false, draft: false, data: { status: 'published' } })
    const response = await fetch(origin)
    const html = await response.text()
    const marker = `QA ${placement} &amp; link`
    checks[`${placement}Rendered`] = response.status === 200 && html.includes(marker) && html.includes(placement === 'footer' ? 'cms-footer-nav' : 'cms-utility-nav')
    await payload.update({ collection: 'navigationMenuItems', id: item.id, user: editor, overrideAccess: false, data: { label: 'Changed draft' } })
    const after = await (await fetch(origin)).text()
    checks[`${placement}Withdrawn`] = !after.includes(marker) && !after.includes('Changed draft')
  }
  const source = await payload.create({ collection: 'researchEvidence', user: editor, overrideAccess: false, data: { title: 'Synthetic index source', sourceType: 'other', sourceUrl: 'https://example.invalid/index' } })
  await payload.update({ collection: 'researchEvidence', id: source.id, user: reviewer, overrideAccess: false, data: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active' } })
  const claims = [{ claimId: 'synthetic-claim', evidenceId: 'synthetic-evidence', statement: 'Synthetic fixture only', source: source.id, stance: 'supports' }]
  const article = await payload.create({ collection: 'scientificArticles', user: editor, overrideAccess: false, data: { title: 'Synthetic index article', slug: `index-article-${suffix}`, summary: 'Synthetic', body: 'Synthetic', sources: [source.id], claims } })
  const news = await payload.create({ collection: 'medicalNews', user: editor, overrideAccess: false, data: { title: 'Synthetic index news', slug: `index-news-${suffix}`, summary: 'Synthetic', body: 'Synthetic', newsType: 'pharmaceutical', sources: [source.id], claims } })
  const before = await (await fetch(new URL('/learn/science/', origin))).text()
  checks.draftNotIndexed = !before.includes(article.slug)
  await payload.update({ collection: 'scientificArticles', id: article.id, user: reviewer, overrideAccess: false, draft: false, data: { reviewStatus: 'approved', visibility: 'preview' } })
  await payload.update({ collection: 'medicalNews', id: news.id, user: reviewer, overrideAccess: false, draft: false, data: { reviewStatus: 'approved', visibility: 'preview' } })
  const science = await (await fetch(new URL('/learn/science/', origin))).text()
  const drugs = await (await fetch(new URL('/learn/drug-news/', origin))).text()
  checks.approvedArticleIndexed = science.includes(`/articles/${article.slug}`) && science.includes('Synthetic index source')
  checks.approvedNewsIndexed = drugs.includes(`/news/${news.slug}`)
  await payload.update({ collection: 'researchEvidence', id: source.id, user: reviewer, overrideAccess: false, data: { evidenceStatus: 'rejected' } })
  const revoked = await (await fetch(new URL('/learn/science/', origin))).text()
  checks.revokedContentRemoved = !revoked.includes(article.slug)
  if (Object.keys(checks).length !== 8 || !Object.values(checks).every(Boolean)) throw new Error('Menu and content index qualification failed.')
} finally {
  await writeFile(path.resolve(process.cwd(), '..', 'evidence', 'v65', 'menu-placements-qualification.json'), JSON.stringify({ checks, passed: Object.keys(checks).length === 8 && Object.values(checks).every(Boolean) }, null, 2))
  await payload.db.destroy?.()
}
