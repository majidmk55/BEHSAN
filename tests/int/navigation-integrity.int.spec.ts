import { describe, expect, it, vi } from 'vitest'
import { NavigationMenuItems } from '../../src/collections/NavigationMenuItems'
import { ContentReviews } from '../../src/collections/ContentReviews'

describe('navigation and review integrity', () => {
  it('rejects deleting a menu parent with children', async () => {
    const find = vi.fn().mockResolvedValue({ docs: [{ id: 2 }] })
    const hook = NavigationMenuItems.hooks!.beforeDelete![0]
    await expect(hook({ id: 1, req: { payload: { find } } } as never)).rejects.toThrow()
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ where: { parent: { equals: 1 } } }))
  })

  it('allows deleting a leaf', async () => {
    const hook = NavigationMenuItems.hooks!.beforeDelete![0]
    await expect(hook({ id: 2, req: { payload: { find: vi.fn().mockResolvedValue({ docs: [] }) } } } as never)).resolves.toBeUndefined()
  })

  it('denies deletion of review history through collection access', () => {
    expect(ContentReviews.access!.delete!({ req: { user: { role: 'administrator' } } } as never)).toBe(false)
  })
})
