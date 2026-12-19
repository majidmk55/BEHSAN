import type { Field } from 'payload'

export const claimFields: Field = {
  name: 'claims', label: 'ادعاها و پیوند شواهد', type: 'array',
  fields: [
    { name: 'claimId', label: 'شناسه ادعا', type: 'text', required: true },
    { name: 'statement', label: 'متن دقیق ادعا', type: 'textarea', required: true },
    { name: 'evidenceId', label: 'شناسه شاهد', type: 'text', required: true },
    { name: 'source', label: 'منبع', type: 'relationship', relationTo: 'researchEvidence', required: true },
    { name: 'stance', label: 'نقش شاهد', type: 'select', required: true, options: [
      { label: 'پشتیبان', value: 'supports' }, { label: 'متعارض', value: 'contradicts' }, { label: 'زمینه', value: 'context' },
    ] },
    { name: 'uncertainty', label: 'عدم قطعیت', type: 'textarea' },
    { name: 'conflictResolution', label: 'توضیح تعارض و تصمیم بازبین', type: 'textarea' },
  ],
}

export function requireClaimEvidence(value: unknown, sourceIDs: (number | string)[]): void {
  if (!Array.isArray(value) || !value.length) throw new Error('برای تأیید محتوا پیوند ادعا و شاهد لازم است.')
  const allowed = new Set(sourceIDs.map(String))
  const evidenceIDs = new Set<string>()
  const claims = new Map<string, { statement: string; supports: boolean; conflict: boolean; resolved: boolean }>()
  for (const row of value) {
    if (!row || typeof row !== 'object' || typeof row.claimId !== 'string' || typeof row.statement !== 'string' || typeof row.evidenceId !== 'string') throw new Error('Invalid claim record.')
    const source = typeof row.source === 'object' && row.source ? row.source.id : row.source
    if (!row.claimId?.trim() || !row.statement?.trim() || !row.evidenceId?.trim() || !allowed.has(String(source)) || !['supports', 'contradicts', 'context'].includes(row.stance)) {
      throw new Error('شناسه، متن، نقش و منبع هر شاهد باید معتبر باشند.')
    }
    const evidenceKey = row.evidenceId.trim()
    const claimKey = row.claimId.trim()
    if (evidenceIDs.has(evidenceKey)) throw new Error('شناسه شاهد باید یکتا باشد.')
    evidenceIDs.add(evidenceKey)
    const claim = claims.get(claimKey) ?? { statement: row.statement.trim(), supports: false, conflict: false, resolved: false }
    if (claim.statement !== row.statement.trim()) throw new Error('متن یک شناسه ادعا باید یکسان باشد.')
    claim.supports ||= row.stance === 'supports'
    if (row.stance === 'contradicts' && (typeof row.conflictResolution !== 'string' || !row.conflictResolution.trim())) throw new Error('Each contradictory evidence record requires a documented resolution.')
    claim.conflict ||= row.stance === 'contradicts'
    claim.resolved ||= (row.stance === 'contradicts' && typeof row.conflictResolution === 'string' && Boolean(row.conflictResolution.trim()))
    claims.set(claimKey, claim)
  }
  for (const claim of claims.values()) {
    if (!claim.supports || (claim.conflict && !claim.resolved)) throw new Error('هر ادعا به شاهد پشتیبان و برای تعارض به تصمیم مستند نیاز دارد.')
  }
}
