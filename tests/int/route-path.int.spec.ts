import { describe, expect, it } from 'vitest'
import { isManagedPagePath } from '../../src/utils/route-path'

describe('managed route ownership', () => {
  it('accepts canonical site paths', () => {
    expect(isManagedPagePath('/')).toBe(true)
    expect(isManagedPagePath('/services/home-care/')).toBe(true)
  })
  it('rejects reserved, ambiguous and noncanonical paths', () => {
    for (const path of ['/admin/', '/API/test/', '/draft-preview/', '/articles/x/', '/services', '//evil/', '/a/../', '/a//b/']) {
      expect(isManagedPagePath(path), path).toBe(false)
    }
  })
})
