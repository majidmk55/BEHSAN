import 'dotenv/config'
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { JSDOM } from 'jsdom'
import { getPayload } from 'payload'
import config from '../payload.config'

const root = path.resolve(process.cwd(), 'private-templates', 'legacy-pages')

async function findPages(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const fullPath = path.join(directory, entry.name)
    return entry.isDirectory() ? findPages(fullPath) : entry.name === 'index.html' ? [fullPath] : []
  }))
  return nested.flat()
}

function normalizedBody(html: string): { title: string; seoTitle: string; seoDescription: string; body: string } {
  const document = new JSDOM(html).window.document
  const main = document.querySelector('main') ?? document.body
  const title = main.querySelector('h1')?.textContent?.trim() || document.title.trim() || 'صفحهٔ بهسان'
  const seoTitle = document.title.trim().slice(0, 70)
  const seoDescription = (document.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim().slice(0, 160)
  const body = Array.from(main.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,summary'))
    .map((element) => element.textContent?.replace(/\s+/g, ' ').trim())
    .filter((text): text is string => Boolean(text))
    .join('\n\n')
  return { title, seoTitle, seoDescription, body: body || title }
}

async function main() {
  const payload = await getPayload({ config: await config })
  let created = 0
  let skipped = 0
  try {
    const files = (await findPages(root)).sort()
    for (const file of files) {
      const relative = path.relative(root, file).split(path.sep).join('/')
      const directory = path.posix.dirname(relative)
      const routePath = directory === '.' ? '/' : `/${directory}/`
      const segments = directory === '.' ? ['home'] : directory.split('/')
      const slug = segments.join('-').toLowerCase()
      const html = await readFile(file, 'utf8')
      const sourceSha256 = createHash('sha256').update(html, 'utf8').digest('hex')
      const existing = await payload.find({
        collection: 'pages',
        where: { routePath: { equals: routePath } },
        limit: 1,
        overrideAccess: true,
      })
      if (existing.docs.length) {
        skipped += 1
        continue
      }
      const content = normalizedBody(html)
      await payload.create({
        collection: 'pages',
        draft: true,
        overrideAccess: true,
        data: {
          title: content.title,
          slug,
          routePath,
          sourcePath: `public/legacy-pages/${relative}`,
          sourceSha256,
          body: content.body,
          seoTitle: content.seoTitle,
          seoDescription: content.seoDescription,
          canonicalPath: routePath,
          visibility: 'draft',
        },
      })
      created += 1
    }
    process.stdout.write(JSON.stringify({ sourcePages: files.length, created, skipped, defaultVisibility: 'draft' }, null, 2) + '\n')
  } finally {
    await payload.destroy()
  }
}

main().catch((error) => {
  console.error('Legacy page import failed.', error)
  process.exitCode = 1
})
