import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { request } from 'node:http'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload } from 'payload'
import config from '../src/payload.config'

const origin = process.env.BEHSAN_LOCAL_ORIGIN || 'http://127.0.0.1:3102'
const evidencePath = path.resolve(process.cwd(), '..', 'evidence', 'v65', 'navigation-render-qualification.json')

function get(url: string): Promise<{ status: number; robots: string; html: string }> {
  return new Promise((resolve, reject) => {
    const req = request(url, { method: 'GET' }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
      res.on('end', () => resolve({
        status: res.statusCode ?? 0,
        robots: String(res.headers['x-robots-tag'] ?? ''),
        html: Buffer.concat(chunks).toString('utf8'),
      }))
    })
    req.on('error', reject)
    req.end()
  })
}

async function main() {
  const payload = await getPayload({ config: await config })
  const suffix = randomUUID()
  const password = `V65-navigation-${randomBytes(24).toString('base64url')}-Aa9!`
  let editorID: number | undefined
  let reviewerID: number | undefined
  let itemID: number | undefined
  let menuID: number | undefined
  let menuWasPublished = false
  let cleanupPassed = false
  const evidence: Record<string, unknown> = {
    checkedAtLocal: new Date().toISOString(),
    origin,
    method: 'temporary CMS menu item + reviewer publication + direct loopback HTTP request',
    secretsIncluded: false,
  }
  try {
    const menus = await payload.find({
      collection: 'navigationMenus',
      where: { slug: { equals: 'primary' } },
      limit: 1,
      overrideAccess: true,
    })
    const menu = menus.docs[0]
    if (!menu) throw new Error('Imported primary menu is missing.')
    if (menu.status !== 'draft') throw new Error('Primary menu must be draft before this isolated qualification.')
    menuID = menu.id
    evidence.menuId = menu.id

    const users = await Promise.all((['editor', 'reviewer'] as const).map((role) => payload.create({
      collection: 'users',
      data: { email: `${role}-navigation-qualification-${suffix}@example.invalid`, password, role, ...(role === 'reviewer' ? { clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } : {}) },
      draft: true,
      overrideAccess: true,
    })))
    const [editor, reviewer] = users
    editorID = editor.id
    reviewerID = reviewer.id

    const item = await payload.create({
      collection: 'navigationMenuItems',
      user: editor,
      overrideAccess: false,
      data: { menu: menu.id, label: 'CMS QA Navigation Marker', routePath: '/services/', sortOrder: 10000 },
    })
    itemID = item.id
    const published = await payload.update({
      collection: 'navigationMenus',
      id: menu.id,
      user: reviewer,
      draft: false,
      overrideAccess: false,
      data: { status: 'published', reviewNotes: 'Synthetic local-only navigation qualification.' },
    })
    menuWasPublished = published.status === 'published'
    const response = await get(new URL('/', origin).toString())
    const hasMarker = response.html.includes('CMS QA Navigation Marker')
    const expected = response.status === 200 && /noindex/i.test(response.robots) && response.html.includes('dir="rtl"') && hasMarker
    evidence.response = { status: response.status, xRobotsTag: response.robots, persianRtl: response.html.includes('dir="rtl"') && response.html.includes('lang="fa"'), markerRendered: hasMarker, passed: expected }
    if (!expected) throw new Error('The published CMS menu did not render as expected in the private local page response.')
  } finally {
    try {
      if (itemID !== undefined) await payload.delete({ collection: 'navigationMenuItems', id: itemID, overrideAccess: true })
      if (menuWasPublished && menuID !== undefined) {
        await payload.update({ collection: 'navigationMenus', id: menuID, draft: false, data: { status: 'draft' }, overrideAccess: true })
      }
      if (editorID !== undefined) await payload.delete({ collection: 'users', id: editorID, overrideAccess: true })
      if (reviewerID !== undefined) await payload.delete({ collection: 'users', id: reviewerID, overrideAccess: true })
      const finalMenu = menuID === undefined ? undefined : await payload.findByID({ collection: 'navigationMenus', id: menuID, overrideAccess: true })
      const finalItems = menuID === undefined ? undefined : await payload.find({ collection: 'navigationMenuItems', where: { menu: { equals: menuID } }, limit: 500, overrideAccess: true })
      const testUsers = await payload.find({ collection: 'users', where: { email: { contains: `navigation-qualification-${suffix}` } }, limit: 10, overrideAccess: true })
      cleanupPassed = finalMenu?.status === 'draft' && !finalItems?.docs.some((candidate) => candidate.label === 'CMS QA Navigation Marker') && testUsers.totalDocs === 0
      evidence.cleanup = { menuReturnedToDraft: finalMenu?.status === 'draft', testMarkerRemoved: !finalItems?.docs.some((candidate) => candidate.label === 'CMS QA Navigation Marker'), temporaryUsersRemoved: testUsers.totalDocs === 0, passed: cleanupPassed }
    } catch (error) {
      evidence.cleanupError = error instanceof Error ? error.message : String(error)
    }
    evidence.passed = (evidence.response as { passed?: boolean } | undefined)?.passed === true && cleanupPassed
    await writeFile(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8')
    await payload.destroy()
  }
  if (!evidence.passed) throw new Error('Navigation rendering qualification failed; inspect navigation-render-qualification.json.')
  process.stdout.write(`${JSON.stringify(evidence, null, 2)}\n`)
}

main().catch((error) => {
  console.error('Navigation rendering qualification failed.', error)
  process.exitCode = 1
})
