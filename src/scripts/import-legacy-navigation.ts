import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { JSDOM } from 'jsdom'
import { getPayload } from 'payload'
import config from '../payload.config'

const root = path.resolve(process.cwd(), 'private-templates', 'legacy-pages')
const homeFile = path.join(root, 'index.html')
const localOrigin = 'https://behsan.invalid'

function normalizedRoute(href: string): string | undefined {
  try {
    const url = new URL(href, `${localOrigin}/`)
    if (url.origin !== localOrigin || url.search || url.hash) return undefined
    let pathname = decodeURIComponent(url.pathname)
    if (pathname.toLowerCase().endsWith('/index.html')) pathname = pathname.slice(0, -'index.html'.length)
    if (!pathname.endsWith('/')) pathname += '/'
    return /^\/(?:[A-Za-z0-9_-]+\/)*$/.test(pathname) ? pathname : undefined
  } catch {
    return undefined
  }
}

async function main() {
  const payload = await getPayload({ config: await config })
  try {
    const existing = await payload.find({
      collection: 'navigationMenus',
      where: { slug: { equals: 'primary' } },
      limit: 1,
      overrideAccess: true,
    })
    if (existing.docs.length) throw new Error('منوی primary از قبل وجود دارد؛ importer برای جلوگیری از بازنویسی متوقف شد.')

    const staff = await payload.find({
      collection: 'users',
      where: { role: { in: ['administrator', 'editor'] } },
      limit: 1,
      overrideAccess: true,
    })
    let editor = staff.docs[0]
    let temporaryEditorID: number | string | undefined
    if (!editor) {
      const temporary = await payload.create({
        collection: 'users',
        overrideAccess: true,
        data: {
          email: `navigation-import-${randomUUID()}@example.invalid`,
          password: `V65-${randomBytes(24).toString('base64url')}-Aa9!`,
          role: 'editor',
        },
      })
      editor = temporary
      temporaryEditorID = temporary.id
    }

    const pages = await payload.find({ collection: 'pages', limit: 500, overrideAccess: true })
    const knownRoutes = new Set(pages.docs.map((page) => page.routePath).filter((value): value is string => typeof value === 'string'))
    const html = await readFile(homeFile, 'utf8')
    const document = new JSDOM(html).window.document
    const nav = document.querySelector('nav[aria-label="منوی اصلی"]')
    if (!nav) throw new Error('منوی اصلی در فایل خانه یافت نشد.')

    let menuID: number | string | undefined
    let created = 0
    let skipped = 0
    let completed = false
    try {
      const menu = await payload.create({
        collection: 'navigationMenus',
        user: editor,
        draft: false,
        data: { title: 'منوی اصلی', slug: 'primary', placement: 'primary', status: 'draft', reviewNotes: 'از منوی صفحهٔ خانه استخراج شده؛ نیازمند تأیید بازبین.' },
        overrideAccess: false,
      })
      menuID = menu.id
      const addItems = async (container: Element, parent?: number): Promise<void> => {
        let order = 0
        for (const child of Array.from(container.children)) {
          if (child.tagName.toLowerCase() === 'a') {
            const anchor = child as HTMLAnchorElement
            const routePath = normalizedRoute(anchor.getAttribute('href') || '')
            if (!routePath || !knownRoutes.has(routePath)) {
              skipped += 1
              continue
            }
            await payload.create({
              collection: 'navigationMenuItems',
              user: editor,
              overrideAccess: false,
              data: {
                menu: menu.id,
                ...(parent !== undefined ? { parent } : {}),
                label: anchor.textContent?.trim() || 'پیوند',
                routePath,
                sortOrder: order++,
              },
            })
            created += 1
            continue
          }
          if (child.tagName.toLowerCase() === 'details') {
            const label = child.querySelector(':scope > summary')?.textContent?.trim()
            if (!label) {
              skipped += 1
              continue
            }
            const group = await payload.create({
              collection: 'navigationMenuItems',
              user: editor,
              overrideAccess: false,
              data: {
                menu: menu.id,
                ...(parent !== undefined ? { parent } : {}),
                label,
                sortOrder: order++,
              },
            })
            created += 1
            await addItems(child.querySelector('.dropdown') ?? child, group.id)
          }
        }
      }
      await addItems(nav)
      completed = true
      process.stdout.write(JSON.stringify({ menuID: menu.id, status: menu.status, createdItems: created, skippedLinks: skipped, linkedRoutes: knownRoutes.size, source: 'public/legacy-pages/index.html', publicationRequired: true }, null, 2) + '\n')
    } finally {
      if (!completed && menuID !== undefined) {
        await payload.delete({ collection: 'navigationMenuItems', where: { menu: { equals: menuID } }, overrideAccess: true })
        await payload.delete({ collection: 'navigationMenus', id: menuID, overrideAccess: true })
      }
      if (temporaryEditorID !== undefined) await payload.delete({ collection: 'users', id: temporaryEditorID, overrideAccess: true })
    }
  } finally {
    await payload.destroy()
  }
}

main().catch((error) => {
  console.error('Legacy navigation import failed.', error)
  process.exitCode = 1
})
