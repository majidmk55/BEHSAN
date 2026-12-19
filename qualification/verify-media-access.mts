import 'dotenv/config'
import { createHash } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { getPayload } from 'payload'
import config from '../src/payload.config.ts'

const origin = process.env.BEHSAN_LOCAL_ORIGIN || 'http://127.0.0.1:3100'
const evidencePath = path.resolve('../evidence/v65/media-access-qualification.json')
const payload = await getPayload({ config: await config })
const tempDir = await mkdtemp(path.join(tmpdir(), 'behsan-v65-media-qualification-'))
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const password = `V65-media-${Math.random().toString(36).slice(2)}-Aa9!`
let editor: Awaited<ReturnType<typeof payload.create<'users'>>> | undefined
let mediaID: number | undefined
let diagnosticUserEmail: string | undefined
let result: Record<string, unknown> = { candidate: origin, startedAt: new Date().toISOString() }

try {
  diagnosticUserEmail = `media-qualification-${suffix}@example.invalid`
  editor = await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email: diagnosticUserEmail, password, role: 'editor' },
  })
  const filePath = path.join(tempDir, `behsan-rights-${suffix}.png`)
  await sharp({ create: { width: 3, height: 2, channels: 3, background: '#008080' } }).png().toFile(filePath)
  const bytes = Buffer.from(await (await import('node:fs/promises')).readFile(filePath))
  const expectedHash = createHash('sha256').update(bytes).digest('hex')
  const media = await payload.create({
    collection: 'media',
    overrideAccess: false,
    user: editor,
    filePath,
    data: { alt: 'Synthetic local rights qualification fixture', rightsStatus: 'pending' },
  })
  mediaID = media.id
  const fileUrl = `${origin}/api/media/file/${encodeURIComponent(media.filename)}`
  const pendingResponse = await fetch(fileUrl)
  const pendingBytes = await pendingResponse.arrayBuffer()
  const pendingHidden = pendingResponse.status === 403 || pendingResponse.status === 404

  await payload.update({
    collection: 'media', id: media.id, user: editor, overrideAccess: false,
    data: { rightsOwner: 'Synthetic local test owner', rightsEvidence: 'Fixture created and owned by this local qualification.' },
  })
  await payload.update({
    collection: 'media', id: media.id, user: editor, overrideAccess: false,
    data: { rightsStatus: 'owned' },
  })
  const approvedResponse = await fetch(fileUrl)
  const approvedBytes = Buffer.from(await approvedResponse.arrayBuffer())
  const approvedHash = createHash('sha256').update(approvedBytes).digest('hex')

  await payload.update({
    collection: 'media', id: media.id, user: editor, overrideAccess: false,
    data: { alt: 'Material metadata edit after rights review' },
  })
  const changedResponse = await fetch(fileUrl)
  const changedBytes = await changedResponse.arrayBuffer()
  const storedAfterEdit = await payload.findByID({ collection: 'media', id: media.id, overrideAccess: true })
  const pendingQuery = await payload.find({
    collection: 'media', where: { id: { equals: media.id } }, limit: 1, overrideAccess: false,
  })

  result = {
    candidate: origin,
    startedAt: result.startedAt,
    finishedAt: new Date().toISOString(),
    mediaId: media.id,
    filename: media.filename,
    pendingFileStatus: pendingResponse.status,
    pendingFileHidden: pendingHidden,
    pendingResponseBytes: pendingBytes.byteLength,
    sha256Stored: media.assetSha256,
    sha256Expected: expectedHash,
    sha256MatchesSource: media.assetSha256 === expectedHash,
    approvedFileStatus: approvedResponse.status,
    approvedFileContentType: approvedResponse.headers.get('content-type'),
    sha256ServedBytes: approvedHash,
    sha256ServedMatchesSource: approvedHash === expectedHash,
    changedFileStatus: changedResponse.status,
    changedResponseBytes: changedBytes.byteLength,
    statusAfterMaterialEdit: storedAfterEdit.rightsStatus,
    publicRecordsAfterMaterialEdit: pendingQuery.totalDocs,
  }
  const passed = pendingHidden &&
    media.assetSha256 === expectedHash &&
    approvedResponse.status === 200 &&
    approvedHash === expectedHash &&
    (changedResponse.status === 403 || changedResponse.status === 404) &&
    storedAfterEdit.rightsStatus === 'pending' &&
    pendingQuery.totalDocs === 0
  result.passed = passed
  await writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  console.log(JSON.stringify(result, null, 2))
  if (!passed) process.exitCode = 1
} catch (error) {
  result = {
    ...result,
    finishedAt: new Date().toISOString(),
    passed: false,
    error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
  }
  await writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  console.error(JSON.stringify(result, null, 2))
  process.exitCode = 1
} finally {
  if (mediaID !== undefined) await payload.delete({ collection: 'media', id: mediaID, overrideAccess: true })
  if (editor !== undefined) await payload.delete({ collection: 'users', id: editor.id, overrideAccess: true })
  await rm(tempDir, { recursive: true, force: true })
  const remainingMedia = await payload.find({ collection: 'media', limit: 1, overrideAccess: true })
  const remainingDiagnosticUsers = await payload.find({
    collection: 'users', where: { email: { equals: diagnosticUserEmail ?? '' } }, limit: 1, overrideAccess: true,
  })
  result.cleanup = { mediaRecordsRemaining: remainingMedia.totalDocs, diagnosticUsersRemaining: remainingDiagnosticUsers.totalDocs }
  result.passed = result.passed === true && remainingMedia.totalDocs === 0 && remainingDiagnosticUsers.totalDocs === 0
  result.finishedAt = new Date().toISOString()
  await writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  if (!result.passed) process.exitCode = 1
  await payload.destroy()
}
