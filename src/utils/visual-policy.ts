/** Validate existing visual data without inventing or coercing values. */
export function validVisualRows(kind: unknown, rows: unknown, edges: unknown): boolean {
  if (typeof kind !== 'string' || !['table','bar_chart','timeline','flowchart','concept_map'].includes(kind) || !Array.isArray(rows) || !rows.length || rows.length > 30 || !Array.isArray(edges)) return false
  const keys = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row.key !== 'string' || !row.key.trim() || keys.has(row.key) || typeof row.label !== 'string' || !row.label.trim()) return false
    keys.add(row.key)
    if (kind === 'bar_chart' && (typeof row.originalValue !== 'number' || !Number.isFinite(row.originalValue) || row.originalValue < 0)) return false
  }
  if (['flowchart','concept_map'].includes(kind) && !edges.length) return false
  return [...edges].every(edge => edge && keys.has(edge.from) && keys.has(edge.to) && edge.from !== edge.to)
}
