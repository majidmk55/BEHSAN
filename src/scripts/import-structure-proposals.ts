import { config as loadEnv } from 'dotenv'
import { randomBytes, randomUUID } from 'node:crypto'
import modules from '../legacy/module-drafts.json'
import legacy from '../legacy/slot-manifest.json'

loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(database.protocol) || database.hostname !== '127.0.0.1' || database.port !== '5443' || database.pathname !== '/behsan_v65') {
  throw new Error('The isolated V6.5 database is required.')
}
const { getPayload } = await import('payload')
const { default: config } = await import('../payload.config')
const payload = await getPayload({ config })
try {
  for (const entry of modules) {
    const slug = `module-${entry.slug}`
    const type = entry.type as 'service' | 'content' | 'topic'
    const parentSlug = `legacy-${entry.parentRoute.split('/').filter(Boolean).join('-') || 'home'}`
    const parents = await payload.find({ collection: 'taxonomies', where: { slug: { equals: parentSlug } }, draft: true, overrideAccess: true, limit: 1 })
    const parent = parents.docs[0]
    if (!parent || parent.taxonomyType !== type) throw new Error(`Missing matching parent ${parentSlug}`)
    const existing = await payload.find({ collection: 'taxonomies', where: { slug: { equals: slug } }, draft: true, overrideAccess: true, limit: 1 })
    const taxonomy = existing.docs[0] ?? await payload.create({ collection: 'taxonomies', draft: true, overrideAccess: true, data: {
      title: entry.title, slug, taxonomyType: type, parent: parent.id, status: 'draft', description: entry.review,
    } })
    const pages = await payload.find({ collection: 'pages', where: { routePath: { equals: entry.route } }, draft: true, overrideAccess: true, limit: 1 })
    if (!pages.docs.length) {
      await payload.create({ collection: 'pages', draft: true, overrideAccess: true, data: {
        title: entry.title, slug, routePath: entry.route, body: entry.body,
        taxonomies: [taxonomy.id], reviewStatus: 'draft', visibility: 'draft', reviewNotes: entry.review,
      } })
      console.log(`Created unapproved draft ${entry.route}`)
    } else console.log(`Preserved existing page ${entry.route}`)
  }

  const menuSlug = 'v65-structure-proposal'
  const existingMenus = await payload.find({ collection: 'navigationMenus', where: { slug: { equals: menuSlug } }, draft: true, overrideAccess: true, limit: 1 })
  if (existingMenus.docs.length) {
    console.log('Preserved existing structure proposal menu; review its completeness manually.')
  } else {
    const staff = await payload.find({ collection: 'users', where: { role: { in: ['administrator', 'editor'] } }, overrideAccess: true, limit: 1 })
    const temporaryEditor = staff.docs.length ? undefined : await payload.create({ collection: 'users', overrideAccess: true, data: {
      email: `structure-import-${randomUUID()}@example.invalid`,
      password: `V65-${randomBytes(24).toString('base64url')}-Aa9!`, role: 'editor',
    } })
    const editor = staff.docs[0] ?? temporaryEditor!
    try {
    const menu = await payload.create({ collection: 'navigationMenus', user: editor, overrideAccess: false, draft: true, data: {
      title: 'پیشنهاد ساختار V6.5', slug: menuSlug, placement: 'primary', status: 'draft',
      reviewNotes: 'پیشنهاد مستقل برای بازبینی ساختار؛ انتشار و تأیید خدمات نیازمند بررسی جداگانه است.',
    } })
    const pages = await payload.find({ collection: 'pages', draft: true, overrideAccess: true, limit: 500 })
    const titles = new Map(pages.docs.map((page) => [page.routePath, page.title]))
    const routes = [...legacy.routes.map((route) => route.routePath), ...modules.map((entry) => entry.route)]
      .filter((route) => route !== '/' && route !== '/search/')
      .sort((a, b) => a.split('/').filter(Boolean).length - b.split('/').filter(Boolean).length || a.localeCompare(b))
    const ids = new Map<string, number>()
    const orders = new Map<number | undefined, number>()
    for (const route of routes) {
      const title = titles.get(route)
      if (!title) throw new Error(`No page for ${route}`)
      const parts = route.split('/').filter(Boolean)
      let parent: number | undefined
      for (let n = parts.length - 1; n > 0; n--) {
        const candidate = ids.get(`/${parts.slice(0, n).join('/')}/`)
        if (candidate !== undefined) { parent = candidate; break }
      }
      const order = orders.get(parent) ?? 0
      const item = await payload.create({ collection: 'navigationMenuItems', user: editor, overrideAccess: false, data: {
        menu: menu.id, label: title, routePath: route, sortOrder: order, ...(parent !== undefined ? { parent } : {}),
      } })
      ids.set(route, item.id)
      orders.set(parent, order + 1)
    }
    console.log(`Created draft proposal menu with ${ids.size} items.`)
    } finally {
      if (temporaryEditor) await payload.delete({ collection: 'users', id: temporaryEditor.id, overrideAccess: true })
    }
  }
} finally { await payload.db.destroy?.() }
