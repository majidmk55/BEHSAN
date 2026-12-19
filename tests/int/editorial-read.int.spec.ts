import { describe, expect, it } from 'vitest'
import { editorialRead, privateEditorialRead } from '../../src/access/editorial-read'

describe('editorial read access', () => {
  const publicFilter = { visibility: { equals: 'preview' } }
  const access = editorialRead(publicFilter)
  it('limits authors to their own drafts and public content', () => {
    expect(access({ req: { user: { id: 7, role: 'author' } } } as never)).toEqual({ or: [publicFilter, { createdBy: { equals: 7 } }] })
  })
  it('keeps anonymous readers restricted and grants editorial staff access', () => {
    expect(access({ req: {} } as never)).toEqual(publicFilter)
    expect(access({ req: { user: { role: 'reviewer' } } } as never)).toBe(true)
  })
})

describe('private editorial read access', () => {
  const access = privateEditorialRead({ visibility: { equals: 'preview' } })
  it('denies anonymous and unrecognized users', () => {
    expect(access({ req: {} } as never)).toBe(false)
    expect(access({ req: { user: { role: 'unknown' } } } as never)).toBe(false)
  })
  it('preserves author ownership filtering and staff access', () => {
    expect(access({ req: { user: { id: 7, role: 'author' } } } as never)).toEqual({ or: [{ visibility: { equals: 'preview' } }, { createdBy: { equals: 7 } }] })
    expect(access({ req: { user: { role: 'reviewer' } } } as never)).toBe(true)
  })
})
