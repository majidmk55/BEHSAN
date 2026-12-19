/** Validate a complete menu snapshot before publication or subtree relocation. */
export function validMenuTree(items: readonly {id: unknown; parent?: unknown}[], maxDepth = 4): boolean {
  const idOf = (v: unknown): string | undefined => {
    if (v && typeof v === 'object' && 'id' in v) v = v.id
    return (typeof v === 'string' && v.trim() || typeof v === 'number' && Number.isSafeInteger(v)) ? String(v) : undefined
  }
  if (!items.length || items.length > 500) return false
  const parents = new Map<string, string | undefined>()
  for (const item of items) {
    const id = idOf(item.id), parent = idOf(item.parent)
    if (!id || parents.has(id) || (item.parent != null && !parent)) return false
    parents.set(id, parent)
  }
  for (const id of parents.keys()) {
    const seen = new Set<string>()
    let cursor: string | undefined = id
    while (cursor !== undefined) {
      if (!parents.has(cursor) || seen.has(cursor) || seen.size >= maxDepth) return false
      seen.add(cursor)
      cursor = parents.get(cursor)
    }
  }
  return true
}
