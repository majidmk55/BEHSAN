/** Extract only existing editorial text; never generate clinical claims. */
export function answerSummary(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (!text || text.length > 1200 || /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return undefined
  return text
}
