/** Only local development origins may authenticate with cookies. */
export function localCsrfOrigins(value?: string): string[] {
  const origins = new Set(['http://127.0.0.1:3100'])
  if (value) {
    try {
      const url = new URL(value)
      if (url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port &&
          !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) origins.add(url.origin)
    } catch { /* Invalid origins are excluded. */ }
  }
  return [...origins]
}
