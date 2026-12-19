import { describe, expect, it } from 'vitest'
import { librarySearchWhere, persianSearchTerms } from '../../src/utils/persian-search'

describe('Persian library search', () => {
  it('normalizes Arabic letters, marks and half-spaces', () => {
    expect(persianSearchTerms('پرستاريِ‌منزل').map(v => v[0])).toEqual(['پرستاری', 'منزل'])
    expect(persianSearchTerms('كي')[0]).toContain('كي')
  })
  it('uses AND across terms and OR across title and summary variants', () => {
    const where = librarySearchWhere('پرستاری منزل')
    expect(where).toHaveProperty('and')
    expect(JSON.stringify(where)).toContain('summary')
    expect(JSON.stringify(where)).toContain('پرستاري')
    expect(librarySearchWhere('  ')).toBeUndefined()
  })
  it('bounds query expansion', () => {
    expect(persianSearchTerms(Array(40).fill('ی').join(' ')).length).toBeLessThanOrEqual(12)
    expect(persianSearchTerms('کی')[0].length).toBeLessThanOrEqual(6)
  })
})
