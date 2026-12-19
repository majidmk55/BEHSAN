import { config as loadEnv } from 'dotenv'
import { chromium } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
const origin = new URL(process.env.BEHSAN_LOCAL_ORIGIN || '')
if (database.hostname !== '127.0.0.1' || database.port !== '5443' || !/^\/behsan_entityqa_[a-z0-9_]+$/.test(database.pathname) || origin.origin !== 'http://127.0.0.1:3106') throw new Error('Isolated QA database and loopback origin required.')
const { getPayload } = await import('payload')
const { default: config } = await import('../src/payload.config')
const payload = await getPayload({ config })
const suffix = randomUUID()
const password = `QA-${randomUUID()}-Aa9!`
const checks: Record<string, boolean> = {}
const browser = await chromium.launch({ executablePath: process.env.BEHSAN_CHROME_PATH, headless: true })
try {
  const editorEmail = `browser-editor-${suffix}@example.invalid`
  await payload.create({ collection: 'users', overrideAccess: true, data: { email: editorEmail, password, role: 'editor' } })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fa-IR' })
  await page.goto(`${origin}/admin/login`, { waitUntil: 'networkidle' })
  await page.locator('input[name="email"]').fill(editorEmail)
  await page.locator('input[name="password"]').fill(password)
  await page.locator('button[type="submit"]').click()
  await page.waitForURL('**/admin', { timeout: 30000 })
  checks.editorLogin = true
  await page.goto(`${origin}/admin/collections/pages/create`, { waitUntil: 'networkidle' })
  await page.locator('input[name="title"]').fill('صفحه آزمون مرورگر')
  await page.locator('input[name="slug"]').fill(`browser-${suffix}`)
  await page.locator('input[name="routePath"]').fill(`/browser-${suffix}/`)
  await page.locator('textarea[name="body"]').fill('متن آزمایشی برای بررسی گردش کار محلی.')
  const save = page.getByRole('button', { name: /save draft|ذخیره پیش|ذخیره پیش‌نویس/i }).first()
  await save.click()
  await page.waitForURL((url) => /\/admin\/collections\/pages\/\d+$/.test(url.pathname), { timeout: 30000 })
  const found = await payload.find({ collection: 'pages', where: { slug: { equals: `browser-${suffix}` } }, draft: true, overrideAccess: true })
  checks.draftPersisted = found.docs.length === 1 && found.docs[0].reviewStatus === 'draft' && found.docs[0].visibility === 'draft'
  checks.privateRouteHidden = (await page.request.get(`${origin}/browser-${suffix}/`)).status() === 404
  await page.screenshot({ path: path.resolve(process.cwd(), '..', 'evidence', 'v65', 'browser', 'admin-draft.png') })
  if (!Object.values(checks).every(Boolean)) throw new Error('Admin browser qualification failed.')
} finally {
  await browser.close()
  await writeFile(path.resolve(process.cwd(), '..', 'evidence', 'v65', 'admin-browser-qualification.json'), JSON.stringify({ checks, passed: Object.keys(checks).length === 3 && Object.values(checks).every(Boolean) }, null, 2))
  await payload.db.destroy?.()
}
