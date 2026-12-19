import { config as loadEnv } from 'dotenv'
import { get } from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { legacyRoute } from '../src/legacy/spec'
import { publicRoutePath } from '../src/utils/route-path'

loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(database.protocol) ||
    !['127.0.0.1', 'localhost'].includes(database.hostname) || database.port !== '5443' ||
    !/^\/behsan_routeqa_[a-z0-9_]+$/.test(database.pathname)) {
  throw new Error('Recovery qualification requires an isolated local behsan_routeqa_ database on port 5443.')
}
const origin = new URL(process.env.BEHSAN_LOCAL_ORIGIN || '')
if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(origin.hostname) ||
    !origin.port || origin.pathname !== '/' || origin.search || origin.hash || origin.username || origin.password) {
  throw new Error('BEHSAN_LOCAL_ORIGIN must be a local HTTP origin with an explicit port.')
}

function fetchLocal(route: string): Promise<{ status: number; robots: string; html: string }> {
  return new Promise((resolve, reject) => {
    const request = get(new URL(route, origin), (response) => {
      let html = ''
      response.setEncoding('utf8')
      response.on('data', (chunk: string) => { html += chunk })
      response.on('end', () => resolve({ status: response.statusCode || 0, robots: String(response.headers['x-robots-tag'] || ''), html }))
      response.on('error', reject)
    })
    request.setTimeout(30000, () => request.destroy(new Error('Local request timed out')))
    request.on('error', reject)
  })
}
function mainHtml(html: string): string {
  const match = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)
  if (!match) throw new Error('Missing main element')
  return match[0]
}
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

async function run() {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config })
  const users: number[] = []
  const results: { route: string; passed: boolean }[] = []
  const evidence: Record<string, unknown> = { passed: false, routes: results }
  const suffix = randomUUID()
  try {
    const password = `QA-${randomUUID()}-Aa9!`
    const editor = await payload.create({ collection: 'users', overrideAccess: true, data: { email: `route-editor-${suffix}@example.invalid`, password, role: 'editor' } })
    users.push(editor.id)
    const reviewer = await payload.create({ collection: 'users', overrideAccess: true, data: { email: `route-reviewer-${suffix}@example.invalid`, password, role: 'reviewer', clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } })
    users.push(reviewer.id)
    const pages = await payload.find({ collection: 'pages', limit: 100, draft: true, overrideAccess: true, depth: 0 })
    const legacy = pages.docs.filter((page) => page.sourcePath?.startsWith('public/legacy-pages/'))
    assert(legacy.length === 28, `Expected 28 legacy pages, found ${legacy.length}`)
    for (const page of legacy) {
      const spec = legacyRoute(page.routePath)
      assert(spec, 'Missing legacy manifest entry')
      await payload.update({ collection: 'pages', id: page.id, user: editor, overrideAccess: false, draft: true, data: { textSlots: spec.slots.map(({ key, sourceText }) => ({ key, text: sourceText })) } })
      await payload.update({ collection: 'pages', id: page.id, user: reviewer, overrideAccess: false, draft: false, data: { reviewStatus: 'approved', visibility: 'preview' } })
    }
    for (const page of legacy) {
      const spec = legacyRoute(page.routePath)
      assert(spec, 'Missing legacy manifest entry')
      const original = await readFile(path.resolve(spec.sourcePath), 'utf8')
      const response = await fetchLocal(publicRoutePath(spec.routePath))
      assert(response.status === 200, `HTTP failure at ${spec.routePath}`)
      assert(/<html\b[^>]*lang="fa"[^>]*dir="rtl"|<html\b[^>]*dir="rtl"[^>]*lang="fa"/i.test(response.html), `RTL missing at ${spec.routePath}`)
      assert(/noindex/i.test(response.robots) && /<meta\b[^>]*noindex/i.test(response.html), `Noindex missing at ${spec.routePath}`)
      const scripts = [...response.html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
      assert(scripts.some((match) => { try { return JSON.parse(match[1])['@type'] === 'WebPage' } catch { return false } }), `WebPage JSON-LD missing at ${spec.routePath}`)
      assert(mainHtml(response.html) === mainHtml(original), `Main differs at ${spec.routePath}`)
      results.push({ route: spec.routePath, passed: true })
    }
    const page = legacy.find((item) => item.routePath === '/')
    assert(page, 'Home page missing')
    const spec = legacyRoute(page.routePath)
    assert(spec, 'Home manifest missing')
    const slot = spec.slots.find((item) => item.kind === 'text' && item.sourceText.trim().length > 0)
    assert(slot, 'No editable text slot')
    const marker = '<script>alert("route-qa")</script>'
    const slots = spec.slots.map(({ key, sourceText }) => ({ key, text: key === slot.key ? marker : sourceText }))
    const edited = await payload.update({ collection: 'pages', id: page.id, user: editor, overrideAccess: false, draft: true, data: { textSlots: slots } })
    assert(edited.reviewStatus === 'in_review' && edited.visibility === 'draft', 'Edit did not invalidate approval')
    const withdrawn = await fetchLocal('/')
    assert(!withdrawn.html.includes('application/ld+json'), 'The previously approved CMS version remained visible after a draft edit')
    await payload.update({ collection: 'pages', id: page.id, user: reviewer, overrideAccess: false, draft: false, data: { reviewStatus: 'approved', visibility: 'preview' } })
    const response = await fetchLocal('/')
    assert(response.status === 200, 'Reapproved page failed')
    const escaped = '&lt;script&gt;alert(&quot;route-qa&quot;)&lt;/script&gt;'
    assert(response.html.includes(escaped) && !response.html.includes(marker), 'Marker was not escaped')
    const original = await readFile(path.resolve(spec.sourcePath), 'utf8')
    const expected = original.slice(0, slot.start) + escaped + original.slice(slot.end)
    assert(mainHtml(response.html) === mainHtml(expected), 'Template structure changed')
    evidence.editInvalidation = true
    evidence.reapprovalEscaping = true
    evidence.passed = true
  } catch (error) {
    evidence.error = error instanceof Error ? error.message : 'Qualification failed'
    process.exitCode = 1
  } finally {
    for (const id of users) {
      try { await payload.delete({ collection: 'users', id, overrideAccess: true }) }
      catch { evidence.cleanupFailed = true; evidence.passed = false; process.exitCode = 1 }
    }
    await payload.destroy()
    const output = path.resolve('../evidence/v65/legacy-route-parity-qualification.json')
    await writeFile(output, JSON.stringify(evidence, null, 2) + '\n')
  }
}
run().catch((error) => { console.error(error instanceof Error ? error.message : 'Qualification failed'); process.exitCode = 1 })

