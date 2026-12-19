import manifest from './slot-manifest.json'

export type LegacySlot = {
  key: string
  kind: 'text' | 'attribute'
  start: number
  end: number
  sourceText: string
  attribute?: string
}

export type LegacyRoute = {
  routePath: string
  sourcePath: string
  sha256: string
  slots: LegacySlot[]
}

const routes = new Map<string, LegacyRoute>(manifest.routes.map((route) => [route.routePath, route as LegacyRoute]))

export function legacyRoute(routePath: unknown): LegacyRoute | undefined {
  return typeof routePath === 'string' ? routes.get(routePath) : undefined
}

export function isLegacySource(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('public/legacy-pages/')
}

export function validLegacySlots(spec: LegacyRoute, value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== spec.slots.length) return false
  const expected = new Set(spec.slots.map((slot) => slot.key))
  const seen = new Set<string>()
  for (const item of value) {
    if (!item || typeof item !== 'object' || typeof item.key !== 'string' || typeof item.text !== 'string') return false
    if (!expected.has(item.key) || seen.has(item.key) || item.text.length === 0 || item.text.length > 10000) return false
    seen.add(item.key)
  }
  return seen.size === expected.size
}
