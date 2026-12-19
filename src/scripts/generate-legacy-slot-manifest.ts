import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { JSDOM } from 'jsdom'

type Slot = { key: string; kind: 'text' | 'attribute'; start: number; end: number; sourceText: string; attribute?: string }
type Route = { routePath: string; sourcePath: string; sha256: string; slots: Slot[] }

const root = path.resolve(process.cwd(), 'private-templates', 'legacy-pages')
const output = path.resolve(process.cwd(), 'src', 'legacy', 'slot-manifest.json')

async function findPages(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  return (await Promise.all(entries.map(async (entry) => {
    const file = path.join(directory, entry.name)
    return entry.isDirectory() ? findPages(file) : entry.name === 'index.html' ? [file] : []
  }))).flat()
}

async function main() {
  const routes: Route[] = []
  for (const file of (await findPages(root)).sort()) {
    const html = await readFile(file, 'utf8')
    const dom = new JSDOM(html, { includeNodeLocations: true })
    const { document, NodeFilter } = dom.window
    const main = document.querySelector('main')
    if (!main) throw new Error(`Missing main element: ${file}`)
    const slots: Omit<Slot, 'key'>[] = []
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const sourceText = node.nodeValue ?? ''
      if (!/[\p{L}\p{N}]/u.test(sourceText) || node.parentElement?.closest('script,style,noscript,svg,template,code,pre,textarea')) continue
      const location = dom.nodeLocation(node)
      if (!location || location.startOffset === undefined || location.endOffset === undefined) throw new Error(`Text location unavailable: ${file}`)
      slots.push({ kind: 'text', start: location.startOffset, end: location.endOffset, sourceText })
    }
    for (const element of Array.from(main.querySelectorAll('[alt],[aria-label],[title]'))) {
      const location = dom.nodeLocation(element) as { attrs?: Record<string, { startOffset: number; endOffset: number }> } | null
      for (const attribute of ['alt', 'aria-label', 'title']) {
        const sourceText = element.getAttribute(attribute)
        const attrLocation = location?.attrs?.[attribute]
        if (!sourceText || !attrLocation) continue
        slots.push({ kind: 'attribute', attribute, start: attrLocation.startOffset, end: attrLocation.endOffset, sourceText })
      }
    }
    slots.sort((left, right) => left.start - right.start)
    for (let index = 1; index < slots.length; index += 1) {
      if (slots[index - 1].end > slots[index].start) throw new Error(`Overlapping slots: ${file}`)
    }
    const relative = path.relative(root, file).split(path.sep).join('/')
    const directory = path.posix.dirname(relative)
    routes.push({
      routePath: directory === '.' ? '/' : `/${directory}/`,
      sourcePath: `public/legacy-pages/${relative}`,
      sha256: createHash('sha256').update(html, 'utf8').digest('hex'),
      slots: slots.map((slot, index) => ({ key: `s${String(index + 1).padStart(4, '0')}`, ...slot })),
    })
    dom.window.close()
  }
  await mkdir(path.dirname(output), { recursive: true })
  await writeFile(output, `${JSON.stringify({ version: 1, routes }, null, 2)}\n`, 'utf8')
  process.stdout.write(`${JSON.stringify({ routes: routes.length, slots: routes.reduce((sum, route) => sum + route.slots.length, 0), output }, null, 2)}\n`)
}

main().catch((error) => {
  console.error('Legacy slot manifest generation failed.', error)
  process.exitCode = 1
})
