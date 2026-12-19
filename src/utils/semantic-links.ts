import { isDisplayableEvidence } from './evidence-policy'
import { publicRoutePath, isManagedPagePath } from './route-path'

export function entityIds(values: unknown): (number | string)[] {
  if (!Array.isArray(values)) return []
  const ids = new Map<string, number | string>()
  for (const value of values) {
    const id = value && typeof value === 'object' ? value.id : value
    if ((typeof id === 'number' && Number.isSafeInteger(id) && id > 0) || (typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id))) ids.set(String(id), id)
  }
  return [...ids.values()]
}

type Candidate = { collection: 'pages' | 'scientificArticles' | 'medicalNews'; item: unknown }
export function rankSemanticLinks(candidates: Candidate[], reviewed: unknown, current: string) {
  const shared = new Set(entityIds(reviewed).map(String))
  const links: { title: string; href: string; score: number }[] = []
  for (const { collection, item } of candidates) {
    if (!item || typeof item !== 'object') continue
    const doc = item as Record<string, unknown>
    if (doc.reviewStatus !== 'approved' || doc.visibility !== 'preview' || typeof doc.title !== 'string' || !doc.title.trim()) continue
    let href: string
    if (collection === 'pages') {
      if (typeof doc.routePath !== 'string' || !isManagedPagePath(doc.routePath)) continue
      href = publicRoutePath(doc.routePath)
    } else {
      if (typeof doc.slug !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(doc.slug) || !Array.isArray(doc.sources) || !doc.sources.length || ![...doc.sources].every(isDisplayableEvidence)) continue
      href = `/${collection === 'scientificArticles' ? 'articles' : 'news'}/${doc.slug}`
    }
    if (href === publicRoutePath(current)) continue
    const score = entityIds(doc.entities).filter(id => shared.has(String(id))).length
    if (score) links.push({ title: doc.title, href, score })
  }
  links.sort((a,b) => b.score - a.score || (a.href < b.href ? -1 : a.href > b.href ? 1 : a.title < b.title ? -1 : a.title > b.title ? 1 : 0))
  const seen = new Set<string>()
  return links.filter(link => { if (seen.has(link.href)) return false; seen.add(link.href); return true }).slice(0,5)
}
