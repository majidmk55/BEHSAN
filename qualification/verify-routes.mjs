import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const base = (process.env.BEHSAN_LOCAL_ORIGIN || 'http://127.0.0.1:3100').replace(/\/$/, '')
const root = path.resolve('public/legacy-pages')
const evidence = process.env.BEHSAN_EVIDENCE_FILE || path.resolve('../evidence/v65/route-integration-smoke.json')

async function findPages(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return findPages(full)
    return entry.name === 'index.html' ? [full] : []
  }))
  return nested.flat()
}

async function check(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'follow' })
    return { status: response.status, contentType: response.headers.get('content-type') }
  } catch (error) {
    return { status: 0, error: error instanceof Error ? error.message : String(error) }
  }
}

const pages = (await findPages(root)).sort()
const routeResults = []
const references = new Set()
let homeHTML = ''
for (const file of pages) {
  const rel = path.relative(root, file)
  const directory = path.dirname(rel)
  const route = directory === '.' ? '/' : `/${directory.split(path.sep).join('/')}/`
  const response = await fetch(`${base}${route}`, { signal: AbortSignal.timeout(30000) })
  const renderedHTML = await response.text()
  if (route === '/') homeHTML = renderedHTML
  const sourceHTML = await readFile(file, 'utf8')
  for (const match of sourceHTML.matchAll(/(?:href|src)=["']([^"']+)["']/g)) {
    const raw = match[1]
    if (/^(?:#|mailto:|tel:|javascript:|data:)/i.test(raw)) continue
    try {
      const resolved = new URL(raw, `${base}${route}`)
      if (resolved.origin === base) references.add(`${resolved.pathname}${resolved.search}`)
    } catch { /* malformed source references are excluded from HTTP checks */ }
  }
  routeResults.push({ route, status: response.status })
}

const localReferences = [...references].filter((ref) => !/^\/(?:api\/|admin(?:\/|$)|preview(?:\/|$)|pages\/)/.test(ref)).sort()
const referenceResults = []
for (const ref of localReferences) referenceResults.push({ path: ref, ...(await check(`${base}${ref}`)) })

const otherRoutesAndAssets = {}
for (const item of ['/admin', '/preview', '/robots.txt', '/assets/style.css', '/assets/nav.js', '/assets/behsan-logo.webp']) {
  otherRoutesAndAssets[item] = await check(`${base}${item}`)
}
const unknownRoute = await check(`${base}/__unmatched_v65__`)
const homeMetadata = {
  status: routeResults.find((item) => item.route === '/')?.status ?? 0,
  persianLanguage: /\blang=["']fa(?:-|["'])/i.test(homeHTML),
  rightToLeft: /\bdir=["']rtl["']/i.test(homeHTML),
  noindex: /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(homeHTML) || /<meta[^>]+content=["'][^"']*noindex[^"']*["'][^>]+name=["']robots["']/i.test(homeHTML),
}
const failedRoutes = routeResults.filter((item) => item.status !== 200)
const failedReferences = referenceResults.filter((item) => item.status !== 200)
const allOtherPassed = Object.values(otherRoutesAndAssets).every((item) => item.status === 200)
const result = {
  candidate: base,
  candidate_type: 'production build',
  source_route_count: pages.length,
  passed_routes: routeResults.length - failedRoutes.length,
  failed_routes: failedRoutes,
  local_reference_count: referenceResults.length,
  passed_local_references: referenceResults.length - failedReferences.length,
  failed_local_references: failedReferences,
  other_routes_and_assets: otherRoutesAndAssets,
  home_metadata: homeMetadata,
  unknown_route_status: unknownRoute.status,
  all_passed: pages.length === 28 && failedRoutes.length === 0 && failedReferences.length === 0 && allOtherPassed && homeMetadata.status === 200 && homeMetadata.persianLanguage && homeMetadata.rightToLeft && homeMetadata.noindex && unknownRoute.status === 404,
}
await writeFile(evidence, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
console.log(JSON.stringify(result, null, 2))
if (!result.all_passed) process.exitCode = 1
