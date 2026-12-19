import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { isLegacySource, legacyRoute, validLegacySlots } from './spec'
import { canonicalUrl, serializeStructuredData } from '../utils/seo-policy'

type ManagedLegacyPage = {
  title: string
  routePath?: string | null
  sourcePath?: string | null
  sourceSha256?: string | null
  seoTitle?: string | null
  seoDescription?: string | null
  canonicalPath?: string | null
  textSlots?: unknown
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] as string)
}

export async function renderLegacyManagedPage(page: ManagedLegacyPage): Promise<string | undefined> {
  if (!isLegacySource(page.sourcePath)) return undefined
  const spec = legacyRoute(page.routePath)
  if (!spec || spec.sourcePath !== page.sourcePath || spec.sha256 !== page.sourceSha256 || !validLegacySlots(spec, page.textSlots)) {
    throw new Error('Legacy page source or editable slots do not match the verified template manifest.')
  }
  const root = path.resolve(process.cwd(), 'private-templates', 'legacy-pages')
  const relative = spec.sourcePath.slice('public/legacy-pages/'.length)
  const file = path.resolve(root, relative)
  if (!file.startsWith(`${root}${path.sep}`)) throw new Error('Legacy template is outside the preserved source directory.')
  const html = await readFile(file, 'utf8')
  if (createHash('sha256').update(html, 'utf8').digest('hex') !== spec.sha256) throw new Error('Legacy template hash mismatch.')

  const values = new Map((page.textSlots as { key: string; text: string }[]).map((slot) => [slot.key, slot.text]))
  let result = html
  for (const slot of [...spec.slots].reverse()) {
    const text = values.get(slot.key) as string
    if (text === slot.sourceText) continue
    const replacement = slot.kind === 'attribute' ? `${slot.attribute}="${escapeHtml(text)}"` : escapeHtml(text)
    result = `${result.slice(0, slot.start)}${replacement}${result.slice(slot.end)}`
  }

  // Route identity comes from the verified manifest, never from editable headings.
  result = result.replace(/<body(?=\s|>)/i, () => `<body data-behsan-route="${escapeHtml(spec.routePath)}"`)

  const title = page.seoTitle || page.title
  if (title) result = result.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(title)}</title>`)
  if (page.seoDescription) {
    const tag = `<meta name="description" content="${escapeHtml(page.seoDescription)}">`
    const pattern = /<meta\b(?=[^>]*\bname=["']description["'])[^>]*>/i
    result = pattern.test(result) ? result.replace(pattern, () => tag) : result.replace(/<\/head>/i, () => `${tag}</head>`)
  }
  const canonical = canonicalUrl(process.env.BEHSAN_PUBLIC_ORIGIN, page.canonicalPath)
  result = result.replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/gi, '')
  const structured = serializeStructuredData({
    '@context': 'https://schema.org', '@type': 'WebPage', name: title,
    description: page.seoDescription || 'پیش‌نمایش خصوصی محتوای بهسان.', inLanguage: 'fa',
    ...(canonical ? { url: canonical } : {}),
  })
  const metadata = `${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}">` : ''}<script type="application/ld+json">${structured}</script>`
  result = result.replace(/<\/head>/i, () => `${metadata}</head>`)
  return result
}
