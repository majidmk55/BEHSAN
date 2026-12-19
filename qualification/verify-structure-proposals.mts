import { config as loadEnv } from 'dotenv'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import modules from '../src/legacy/module-drafts.json'

loadEnv()
const db = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(db.protocol) || db.hostname !== '127.0.0.1' || db.port !== '5443' || db.pathname !== '/behsan_v65') throw new Error('Isolated V6.5 database required.')
const { getPayload } = await import('payload')
const { default: config } = await import('../src/payload.config')
const payload = await getPayload({ config })
const checks: Record<string, boolean> = {}
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message) }
try {
  for (const entry of modules) {
    const result = await payload.find({ collection: 'pages', where: { routePath: { equals: entry.route } }, draft: true, overrideAccess: true, limit: 1, depth: 1 })
    const page = result.docs[0]
    assert(page && page.reviewStatus === 'draft' && page.visibility === 'draft' && page.taxonomies?.length, `Invalid draft ${entry.route}`)
    const publicResult = await payload.find({ collection: 'pages', where: { and: [{ routePath: { equals: entry.route } }, { reviewStatus: { equals: 'approved' } }, { visibility: { equals: 'preview' } }] }, overrideAccess: false, limit: 1 })
    assert(!publicResult.docs.length, `Draft exposed ${entry.route}`)
  }
  checks.allModuleDraftsPrivate = true
  const menu = (await payload.find({ collection: 'navigationMenus', where: { slug: { equals: 'v65-structure-proposal' } }, draft: true, overrideAccess: true, limit: 1 })).docs[0]
  assert(menu?.status === 'draft', 'Draft proposal menu missing')
  const items = (await payload.find({ collection: 'navigationMenuItems', where: { menu: { equals: menu.id } }, overrideAccess: true, limit: 500, depth: 0 })).docs
  assert(items.length === 35 && new Set(items.map((item) => item.routePath)).size === 35, 'Unexpected menu items')
  const byID = new Map(items.map((item) => [item.id, item]))
  for (const item of items) {
    let parent = item.parent
    const seen = new Set<number>([item.id])
    while (parent) {
      const id = typeof parent === 'object' ? parent.id : parent
      assert(!seen.has(id) && byID.has(id), 'Invalid menu hierarchy')
      seen.add(id)
      parent = byID.get(id)?.parent
    }
    assert(seen.size <= 4, 'Menu depth exceeded')
  }
  checks.menuHierarchyValid = true
} finally {
  await writeFile(path.resolve(process.cwd(), '..', 'evidence', 'v65', 'structure-proposal-qualification.json'), JSON.stringify({ checks, passed: Object.keys(checks).length === 2 && Object.values(checks).every(Boolean) }, null, 2))
  await payload.db.destroy?.()
}
