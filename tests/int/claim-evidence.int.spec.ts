import { describe, expect, it } from 'vitest'
import { requireClaimEvidence } from '../../src/access/claim-evidence'

const support = { claimId: 'C1', evidenceId: 'E1', statement: 'Synthetic claim', source: 1, stance: 'supports' }
const conflict = { ...support, evidenceId: 'E2', source: 2, stance: 'contradicts' }

describe('claim evidence validation', () => {
  it('accepts a source-linked supported claim', () => {
    expect(() => requireClaimEvidence([support], [1])).not.toThrow()
  })
  it('rejects missing, unrelated and unresolved conflicting evidence', () => {
    expect(() => requireClaimEvidence([], [1])).toThrow()
    expect(() => requireClaimEvidence([support], [2])).toThrow()
    expect(() => requireClaimEvidence([support, conflict], [1, 2])).toThrow()
    expect(() => requireClaimEvidence([support, { ...conflict, conflictResolution: 'Synthetic review' }], [1, 2])).not.toThrow()
  })
  it('rejects inconsistent claim statements and duplicate evidence IDs', () => {
    expect(() => requireClaimEvidence([support, { ...conflict, statement: 'Different' }], [1, 2])).toThrow()
    expect(() => requireClaimEvidence([support, support], [1])).toThrow()
  })
})
