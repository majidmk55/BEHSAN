// Shared preview SEO policy. No publication authority is granted here.
export function configuredHttpsOrigin(value: string | undefined): string | undefined {
  if (!value || /[\s\\]/.test(value)) return undefined
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) return undefined
    return parsed.origin
  } catch { return undefined }
}

export function canonicalUrl(origin: string | undefined, path: string | null | undefined): string | undefined {
  const trusted = configuredHttpsOrigin(origin)
  if (!trusted || !path || !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]*$/.test(path)) return undefined
  return new URL(path.replace(/\/+$/, '') || '/', trusted).toString()
}

export function serializeStructuredData(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}
