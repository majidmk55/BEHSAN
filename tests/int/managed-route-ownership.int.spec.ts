import { beforeEach, describe, expect, it, vi } from 'vitest'

const { find, getPayload, previewUser } = vi.hoisted(() => ({ find: vi.fn(), getPayload: vi.fn(), previewUser: vi.fn() }))
vi.mock('payload', () => ({ getPayload }))
vi.mock('@/utils/editorial-preview', () => ({ editorialPreviewUser: previewUser }))
vi.mock('@/payload.config', () => ({ default: {} }))
vi.mock('@/utils/navigation', () => ({ renderPublishedPrimaryNavigation: vi.fn(async (_payload, html) => html) }))
vi.mock('@/utils/content-index', () => ({ renderApprovedContentIndex: vi.fn(async (_payload, html) => html) }))
vi.mock('@/legacy/render', () => ({ renderLegacyManagedPage: vi.fn(async () => '<html>managed</html>') }))
vi.mock('@/legacy/spec', () => ({ legacyRoute: (route: string) => route === '/' ? { routePath: '/' } : undefined }))

import { GET } from '../../src/app/(frontend)/[[...path]]/route'

const request = () => new Request('http://127.0.0.1:3111/')
const context = () => ({ params: Promise.resolve({ path: ['services'] }) })

describe('managed route ownership', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    getPayload.mockResolvedValue({ find })
    previewUser.mockResolvedValue({ id: 1, role: "reviewer", collection: "users" })
  })

  it('does not expose the legacy copy of a withdrawn page', async () => {
    find.mockResolvedValue({ docs: [{ id: 1, visibility: 'draft', reviewStatus: 'in_review' }] })
    const response = await GET(request(), context())
    expect(response.status).toBe(404)
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ overrideAccess: true, where: { routePath: { equals: '/services/' } } }))
  })

  it('renders the approved managed representation', async () => {
    find.mockResolvedValue({ docs: [{ id: 1, visibility: 'preview', reviewStatus: 'approved' }] })
    const response = await GET(request(), context())
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('managed')
  })

  it('denies anonymous access to approved private pages', async () => {
    previewUser.mockResolvedValue(null)
    find.mockResolvedValue({ docs: [{ id: 1, visibility: 'preview', reviewStatus: 'approved' }] })
    expect((await GET(request(), context())).status).toBe(404)
  })

  it('does not resurrect a deleted legacy page', async () => {
    find.mockResolvedValue({ docs: [] })
    expect((await GET(request(), context())).status).toBe(404)
  })

  it('serves a neutral landing without exposing draft content', async () => {
    find.mockResolvedValue({ docs: [{ title: 'private draft', visibility: 'draft', reviewStatus: 'in_review' }] })
    const response = await GET(request(), { params: Promise.resolve({ path: [] }) })
    expect(response.status).toBe(200)
    expect(await response.text()).not.toContain('private draft')
  })

  it('fails closed when the CMS cannot be reached', async () => {
    find.mockRejectedValue(new Error('database unavailable'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try { expect((await GET(request(), context())).status).toBe(503) } finally { error.mockRestore() }
  })
})
