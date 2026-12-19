import { config as loadEnv } from 'dotenv'
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'
import manifest from '../legacy/slot-manifest.json'
loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(database.protocol) || database.hostname !== '127.0.0.1' || database.port !== '5443' || database.pathname !== '/behsan_v65') throw new Error('Isolated V6.5 database required.')
const { getPayload } = await import('payload')
const { default: config } = await import('../payload.config')
const payload = await getPayload({ config })
const imported = new Map<string, { id: number; type: 'service' | 'content' | 'topic' | 'medical_news' }>()
try {
  for (const route of [...manifest.routes].sort((a, b) => a.routePath.length - b.routePath.length)) {
    const parts = route.routePath.split('/').filter(Boolean)
    const newsRoutes = new Set(['drug-news', 'medical-news', 'news-drugs', 'science-news'])
    const type = parts[0] === 'services' ? 'service' : parts[0] === 'learn' && newsRoutes.has(parts[1]) ? 'medical_news' : parts[0] === 'learn' ? 'content' : 'topic'
    const slug = `legacy-${parts.join('-') || 'home'}`
    const html = await readFile(route.sourcePath, 'utf8')
    const title = new JSDOM(html).window.document.querySelector('main h1')?.textContent?.trim()
    if (!title) throw new Error(`Missing heading for ${route.routePath}`)
    const existing = await payload.find({ collection: 'taxonomies', where: { slug: { equals: slug } }, draft: true, overrideAccess: true, limit: 1 })
    let node = existing.docs[0]
    if (!node) {
      let parent: number | undefined
      for (let n = parts.length - 1; n >= 1; n--) {
        const candidate = imported.get(`/${parts.slice(0, n).join('/')}/`)
        if (candidate?.type === type) { parent = candidate.id; break }
      }
      node = await payload.create({ collection: 'taxonomies', draft: true, overrideAccess: true, data: {
        title, slug, taxonomyType: type, parent, status: 'draft', description: `پیشنهاد ساختاری از مسیر ${route.routePath}؛ نیازمند تأیید مالک.`,
      } })
    }
    imported.set(route.routePath, { id: node.id, type })
    const pages = await payload.find({ collection: 'pages', where: { routePath: { equals: route.routePath } }, draft: true, overrideAccess: true, limit: 1 })
    const page = pages.docs[0]
    if (page && page.reviewStatus === 'draft' && page.visibility === 'draft' && !page.taxonomies?.length) {
      await payload.update({ collection: 'pages', id: page.id, draft: true, overrideAccess: true, data: { taxonomies: [node.id] } })
    }
  }
  console.log(`Preserved or imported ${imported.size} proposed draft taxonomy nodes.`)
} finally { await payload.db.destroy?.() }
