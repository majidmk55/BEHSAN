/** Shared display eligibility; does not replace clinical approval. */
export function isDisplayableEvidence(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const source = value as Record<string, unknown>
  if (source.evidenceStatus !== 'verified' || source.retractionStatus !== 'active' || (source.correctionStatus !== 'none' && source.correctionStatus !== 'corrected') || typeof source.sourceUrl !== 'string') return false
  if (/[\s\\\u0000-\u001f\u007f]/.test(source.sourceUrl) || !/^https:\/\//i.test(source.sourceUrl)) return false
  try {
    const url = new URL(source.sourceUrl)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch { return false }
}
