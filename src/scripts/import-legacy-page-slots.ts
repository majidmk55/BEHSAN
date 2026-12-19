import 'dotenv/config'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload } from 'payload'
import manifest from '../legacy/slot-manifest.json'
import { isLegacySource, legacyRoute, validLegacySlots } from '../legacy/spec'
import config from '../payload.config'

async function main() {
  const payload = await getPayload({ config: await config })
  let updated = 0
  let unchanged = 0
  let slotCount = 0
  try {
    const result = await payload.find({ collection: 'pages', limit: 500, draft: true, overrideAccess: true })
    const pages = result.docs.filter((page) => isLegacySource(page.sourcePath))
    if (pages.length !== manifest.routes.length) throw new Error('Legacy page count differs from the verified slot manifest.')
    for (const page of pages) {
      const spec = legacyRoute(page.routePath)
      if (!spec || spec.sourcePath !== page.sourcePath || spec.sha256 !== page.sourceSha256) throw new Error(`Legacy source mismatch for ${page.routePath}.`)
      if (page.textSlots?.length && !validLegacySlots(spec, page.textSlots)) throw new Error(`Existing slots require review for ${page.routePath}.`)
      if (!page.textSlots?.length && (page.reviewStatus === 'approved' || page.visibility === 'preview')) throw new Error(`Refusing to alter an approved page: ${page.routePath}.`)
    }
    for (const page of pages) {
      const spec = legacyRoute(page.routePath)!
      slotCount += spec.slots.length
      if (page.textSlots?.length) {
        unchanged += 1
        continue
      }
      await payload.update({
        collection: 'pages', id: page.id, draft: true, overrideAccess: true,
        data: { textSlots: spec.slots.map((slot) => ({ key: slot.key, text: slot.sourceText })) },
      })
      updated += 1
    }
    const evidence = { checkedAtUtc: new Date().toISOString(), pages: pages.length, updated, unchanged, slots: slotCount, sourceManifestMatched: true, approvalChanged: false }
    await writeFile(path.resolve(process.cwd(), '..', 'evidence', 'v65', 'legacy-slot-import.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8')
    process.stdout.write(`${JSON.stringify(evidence, null, 2)}\n`)
  } finally {
    await payload.destroy()
  }
}

main().catch((error) => {
  console.error('Legacy slot import failed.', error)
  process.exitCode = 1
})
