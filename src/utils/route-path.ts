export function publicRoutePath(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

const reservedRoots = new Set(['admin', 'api', 'library', 'articles', 'news', 'pages', 'preview', 'draft-preview', 'draft-content', 'assets', 'legacy-pages', 'my-route', '_next'])

export function isManagedPagePath(value: string): boolean {
  if (!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(value)) return false
  const first = value.split('/')[1]?.toLowerCase()
  return !reservedRoots.has(first ?? '')
}
