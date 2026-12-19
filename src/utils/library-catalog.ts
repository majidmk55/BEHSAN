/**
 * The library preview is restricted to authenticated staff. These pure functions only admit
 * content whose current approval and every populated source pass inspection.
 * This is a display gate, NOT clinical or publication approval.
 */
export type LibraryKind = 'article' | 'news'
export type LibraryQuery = { kind: LibraryKind; q: string; page: number }

type QueryValue = string | string[] | undefined

type Candidate = {
  title?: unknown
  summary?: unknown
  slug?: unknown
  sources?: unknown
  visibility?: unknown
  reviewStatus?: unknown
}

const slugPattern = /^[a-z0-9][a-z0-9_-]{0,99}$/i

function scalar(value: QueryValue): string {
  return typeof value === 'string' ? value : ''
}

export function parseLibraryQuery(input: Record<string, QueryValue>): LibraryQuery {
  const kind = scalar(input.kind) === 'news' ? 'news' : 'article'
  // Truncate only after removing control characters and normalizing unicode.
  const q = scalar(input.q).normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
  const rawPage = scalar(input.page)
  const page = /^\d{1,3}$/.test(rawPage) ? Number(rawPage) : 1
  return { kind, q, page: Number.isSafeInteger(page) && page >= 1 && page <= 100 ? page : 1 }
}

export function isCatalogDisplayable(value: unknown, evidenceGate: (source: unknown) => boolean): value is Candidate & { title: string; summary: string; slug: string; sources: unknown[] } {
  if (!value || typeof value !== 'object') return false
  const doc = value as Candidate
  return doc.visibility === 'preview' && doc.reviewStatus === 'approved' &&
    typeof doc.slug === 'string' && slugPattern.test(doc.slug) &&
    typeof doc.title === 'string' && Boolean(doc.title.trim()) &&
    typeof doc.summary === 'string' && Boolean(doc.summary.trim()) &&
    Array.isArray(doc.sources) && doc.sources.length > 0 && [...doc.sources].every(evidenceGate)
}

export function libraryContentHref(kind: LibraryKind, slug: string): string | null {
  if (!slugPattern.test(slug)) return null
  return `/${kind === 'news' ? 'news' : 'articles'}/${slug}`
}

export function libraryQueryHref({ kind, q, page }: LibraryQuery): string {
  const params = new URLSearchParams({ kind })
  if (q) params.set('q', q)
  if (page > 1) params.set('page', String(page))
  return `/library?${params.toString()}`
}
