import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { getPayload } from 'payload'
import config from '../src/payload.config'

const db = new URL(process.env.DATABASE_URL || '')
if (db.hostname !== '127.0.0.1' || db.port !== '5443' || db.pathname !== '/behsan_v66') throw new Error('Isolated V6.6 database required')
const origin = 'http://127.0.0.1:3116'
const payload = await getPayload({ config: await config })
const email = `preview-${randomUUID()}@example.invalid`
const password = `${randomBytes(24).toString('base64url')}Aa9!`
const checks: Record<string, boolean> = {}
let userID: number | undefined
let pageID: number | undefined
try {
  const user = await payload.create({ collection: 'users', overrideAccess: true, data: { email, password, role: 'administrator' } })
  userID = user.id
  const login = await fetch(`${origin}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
  const cookie = login.headers.getSetCookie().map((part) => part.split(';')[0]).join('; ')
  checks.login = login.ok && Boolean(cookie)
  const anon = await fetch(`${origin}/draft-preview/`)
  checks.anonymousDenied = anon.status === 401
  const preview = await fetch(`${origin}/draft-preview/`, { headers: { Cookie: cookie } })
  const html = await preview.text()
  checks.authenticatedPreview = preview.ok && html.includes('پیش‌نمایش خصوصی پیش‌نویس')
  checks.previewNoStore = preview.headers.get('cache-control')?.includes('no-store') ?? false
  checks.staticSourceDenied = (await fetch(`${origin}/legacy-pages/index.html`)).status === 404
  const slug = `qa-${randomUUID()}`
  const routePath = `/${slug}/`
  const page = await payload.create({ collection: 'pages', user, data: { title: 'Synthetic QA', slug, routePath, body: 'Synthetic content', reviewStatus: 'approved', visibility: 'preview' } })
  pageID = page.id
  checks.approvedRoute = (await fetch(origin + routePath)).status === 200
  await payload.update({ collection: 'pages', id: page.id, user, draft: false, data: { body: 'Changed synthetic content' } })
  checks.withdrawnRouteDenied = (await fetch(origin + routePath)).status === 404
  if (Object.values(checks).some((value) => !value)) throw new Error('Preview qualification failed')
} finally {
  if (pageID) await payload.delete({ collection: 'pages', id: pageID, overrideAccess: true })
  if (userID) await payload.delete({ collection: 'users', id: userID, overrideAccess: true })
  await writeFile('../evidence/preview-workflow.json', JSON.stringify({ checks, scope: 'isolated synthetic workflow', checkedAt: new Date().toISOString() }, null, 2))
  await payload.destroy()
}
