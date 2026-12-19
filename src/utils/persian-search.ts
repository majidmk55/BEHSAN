import type { Where } from 'payload'

/** Bounded spelling variants for title/summary search in Persian and Arabic scripts. */
export function persianSearchTerms(query: string): string[][] {
  const clean = query.normalize('NFKC').slice(0, 80)
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u200c\u200d\s]+/g, ' ').trim()
  if (!clean) return []
  const terms = clean.split(' ')
  // Keep the remaining words in the final term to bound query complexity.
  const bounded = terms.length > 12 ? [...terms.slice(0, 11), terms.slice(11).join(' ')] : terms
  return bounded.map(term => [...new Set([
    term,
    term.replace(/ی/g, 'ي'),
    term.replace(/ی/g, 'ى'),
    term.replace(/ک/g, 'ك'),
    term.replace(/ی/g, 'ي').replace(/ک/g, 'ك'),
    term.replace(/ی/g, 'ى').replace(/ک/g, 'ك'),
  ])])
}

export function librarySearchWhere(query: string): Where | undefined {
  const terms = persianSearchTerms(query)
  if (!terms.length) return undefined
  const and: Where[] = []
  for (const variants of terms) {
    const or: Where[] = []
    for (const value of variants) {
      or.push({ title: { contains: value } }, { summary: { contains: value } })
    }
    and.push({ or })
  }
  return { and }
}
