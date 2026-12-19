import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { getPayload } from 'payload'
import config from '../src/payload.config'

const db = new URL(process.env.DATABASE_URL || '')
if (db.hostname !== '127.0.0.1' || db.port !== '5443' || db.pathname !== '/behsan_v66') throw new Error('Isolated V6.6 database required')
const payload = await getPayload({ config: await config })
const origin = 'http://127.0.0.1:3116'
const password = `${randomBytes(24).toString('base64url')}Aa9!`
const ids: number[] = []
let sourceID: number | undefined
let articleID: number | undefined
const checks: Record<string, boolean> = {}
try {
  const emails = [`author-${randomUUID()}@example.invalid`, `other-${randomUUID()}@example.invalid`]
  const authors = []
  for (const email of emails) {
    const user = await payload.create({ collection: 'users', overrideAccess: true, data: { email, password, role: 'author' } })
    ids.push(user.id)
    authors.push(user)
  }
  const source = await payload.create({ collection: 'researchEvidence', overrideAccess: true, data: {
    title: 'Synthetic preview source', sourceType: 'other', sourceUrl: 'https://example.invalid/fixture', evidenceStatus: 'unverified',
  } })
  sourceID = source.id
  const slug = `qa-${randomUUID()}`
  const article = await payload.create({ collection: 'scientificArticles', user: authors[0], draft: true, data: {
    title: 'Synthetic draft preview', slug, summary: 'Synthetic only', body: 'Synthetic only', sources: [source.id],
    reviewStatus: 'draft', visibility: 'draft',
  } })
  articleID = article.id
  async function login(email: string) {
    const response = await fetch(`${origin}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
    if (!response.ok) throw new Error('Synthetic login failed')
    return response.headers.getSetCookie().map((part) => part.split(';')[0]).join('; ')
  }
  const ownCookie = await login(emails[0])
  const otherCookie = await login(emails[1])
  const path = `/draft-content/article/${slug}`
  const own = await fetch(origin + path, { headers: { Cookie: ownCookie } })
  checks.ownerPreview = own.ok && (await own.text()).includes('Synthetic draft preview')
  checks.otherAuthorDenied = (await fetch(origin + path, { headers: { Cookie: otherCookie } })).status === 404
  checks.anonymousDenied = (await fetch(origin + path)).status === 404
  checks.publicDenied = (await fetch(`${origin}/articles/${slug}`)).status === 404
  if (Object.values(checks).some((value) => !value)) throw new Error('Content preview qualification failed')
} finally {
  if (articleID) await payload.delete({ collection: 'scientificArticles', id: articleID, overrideAccess: true })
  if (sourceID) await payload.delete({ collection: 'researchEvidence', id: sourceID, overrideAccess: true })
  for (const id of ids) await payload.delete({ collection: 'users', id, overrideAccess: true })
  await writeFile('../evidence/content-preview-workflow.json', JSON.stringify({ checks, scope: 'isolated synthetic workflow' }, null, 2))
  await payload.destroy()
}
