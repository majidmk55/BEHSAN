// @vitest-environment node
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'

let payload: Payload

describe('API', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterAll(async () => {
    await payload.destroy()
  })

  it('fetches users', async () => {
    const users = await payload.find({
      collection: 'users',
    })
    expect(users).toBeDefined()
  })

  it('enforces author, reviewer, approval invalidation, and preview access', async () => {
    const baselineCounts = {
      pages: (await payload.find({ collection: 'pages', limit: 1, overrideAccess: true })).totalDocs,
      users: (await payload.find({ collection: 'users', limit: 1, overrideAccess: true })).totalDocs,
      media: (await payload.find({ collection: 'media', limit: 1, overrideAccess: true })).totalDocs,
      researchEvidence: (await payload.find({ collection: 'researchEvidence', limit: 1, overrideAccess: true })).totalDocs,
      contentReviews: (await payload.find({ collection: 'contentReviews', limit: 1, overrideAccess: true })).totalDocs,
      scientificArticles: (await payload.find({ collection: 'scientificArticles', limit: 1, overrideAccess: true })).totalDocs,
      medicalNews: (await payload.find({ collection: 'medicalNews', limit: 1, overrideAccess: true })).totalDocs,
    }
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const password = `V65-test-${Math.random().toString(36).slice(2)}-Aa9!`
    const roles = ['author', 'reviewer', 'editor'] as const
    const identities = await Promise.all(roles.map(async (role) => payload.create({
      collection: 'users',
      data: { email: `${role}-${suffix}@example.invalid`, password, role, ...(role === 'reviewer' ? { clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } : {}) },
      draft: true,
      overrideAccess: true,
    })))
    const [author, reviewer, editor] = identities
    let pageID: number | undefined
    let reviewID: number | undefined
    let evidenceID: number | undefined
    let articleEvidenceID: number | undefined
    let articleID: number | undefined
    let articleReviewID: number | undefined
    let articleReviewSecondID: number | undefined
    let newsEvidenceID: number | undefined
    let newsID: number | undefined
    let newsReviewID: number | undefined
    let mediaID: number | undefined
    let uploadDir: string | undefined
    try {
      uploadDir = await mkdtemp(path.join(tmpdir(), 'behsan-v65-media-'))
      const uploadPath = path.join(uploadDir, `v65-media-${suffix}.png`)
      await sharp({ create: { width: 2, height: 2, channels: 3, background: '#008080' } }).png().toFile(uploadPath)
      const expectedMediaHash = createHash('sha256').update(await readFile(uploadPath)).digest('hex')
      const media = await payload.create({
        collection: 'media',
        user: author,
        overrideAccess: false,
        filePath: uploadPath,
        data: { alt: 'Synthetic local media rights test', rightsStatus: 'pending' },
      })
      mediaID = media.id
      expect(media.assetSha256).toBe(expectedMediaHash)
      const hiddenMedia = await payload.find({ collection: 'media', where: { id: { equals: media.id } }, limit: 1, overrideAccess: false })
      expect(hiddenMedia.docs).toHaveLength(0)
      await payload.update({
        collection: 'media', id: media.id, user: editor, overrideAccess: false,
        data: { rightsOwner: 'Synthetic test owner', rightsEvidence: 'Local test fixture only.' },
      })
      const pendingAfterEvidence = await payload.findByID({ collection: 'media', id: media.id, overrideAccess: true })
      expect(pendingAfterEvidence.rightsStatus).toBe('pending')
      await payload.update({
        collection: 'media', id: media.id, user: editor, overrideAccess: false,
        data: { rightsStatus: 'owned' },
      })
      const visibleMedia = await payload.find({ collection: 'media', where: { id: { equals: media.id } }, limit: 1, overrideAccess: false })
      expect(visibleMedia.docs).toHaveLength(1)
      await payload.update({
        collection: 'media', id: media.id, user: editor, overrideAccess: false,
        data: { alt: 'Changed after rights review' },
      })
      const hiddenAfterEdit = await payload.find({ collection: 'media', where: { id: { equals: media.id } }, limit: 1, overrideAccess: false })
      expect(hiddenAfterEdit.docs).toHaveLength(0)
      const mediaAfterEdit = await payload.findByID({ collection: 'media', id: media.id, overrideAccess: true })
      expect(mediaAfterEdit.rightsStatus).toBe('pending')

      const evidence = await payload.create({
        collection: 'researchEvidence',
        user: editor,
        data: {
          title: 'Synthetic evidence version fixture',
          sourceType: 'other',
          sourceUrl: 'https://example.invalid/evidence',
          evidenceStatus: 'unverified',
        },
      })
      evidenceID = evidence.id
      await payload.update({
        collection: 'researchEvidence', id: evidence.id, user: reviewer,
        data: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active', verificationNotes: 'Synthetic review fixture.' },
      })
      await payload.update({
        collection: 'researchEvidence', id: evidence.id, user: reviewer,
        data: { verificationNotes: 'Reviewer note updated without changing the source.' },
      })
      const evidenceAfterNoteOnly = await payload.findByID({ collection: 'researchEvidence', id: evidence.id, overrideAccess: true })
      expect(evidenceAfterNoteOnly.evidenceStatus).toBe('verified')
      await payload.update({
        collection: 'researchEvidence', id: evidence.id, user: editor,
        data: { title: 'Synthetic evidence changed after review' },
      })
      const changedEvidence = await payload.findByID({ collection: 'researchEvidence', id: evidence.id, overrideAccess: true })
      expect(changedEvidence.evidenceStatus).toBe('unverified')

      const page = await payload.create({
        collection: 'pages',
        draft: true,
        user: author,
        data: {
          title: 'V65 role workflow fixture',
          slug: `v65-role-${suffix}`,
          routePath: `/__v65-role-${suffix}/`,
          body: 'Synthetic, local-only workflow fixture.',
          reviewStatus: 'in_review',
          visibility: 'draft',
        },
      })
      pageID = page.id

      await expect(payload.update({
        collection: 'pages', id: page.id, draft: true, user: author,
        data: { reviewStatus: 'approved', visibility: 'preview' },
      })).rejects.toThrow()

      const hidden = await payload.find({ collection: 'pages', where: { slug: { equals: page.slug } }, limit: 1, overrideAccess: false })
      expect(hidden.docs).toHaveLength(0)

      const review = await payload.create({
        collection: 'contentReviews',
        user: reviewer,
        data: { page: page.id, actor: reviewer.id, action: 'approved', summary: 'Synthetic reviewer approval for workflow test.' },
      })
      reviewID = review.id

      const approved = await payload.find({ collection: 'pages', where: { slug: { equals: page.slug } }, limit: 1, overrideAccess: false })
      expect(approved.docs).toHaveLength(1)
      expect(approved.docs[0]?.reviewStatus).toBe('approved')
      expect(approved.docs[0]?.visibility).toBe('preview')

      await payload.update({
        collection: 'pages', id: page.id, draft: true, user: editor,
        data: { title: 'V65 edited after approval' },
      })
      const invalidated = await payload.find({ collection: 'pages', where: { slug: { equals: page.slug } }, limit: 1, overrideAccess: false })
      expect(invalidated.docs).toHaveLength(0)

      const articleEvidence = await payload.create({
        collection: 'researchEvidence', user: editor,
        data: {
          title: 'Synthetic article evidence fixture',
          sourceType: 'peer_reviewed_study',
          sourceUrl: 'https://example.invalid/article-source',
          evidenceStatus: 'unverified',
        },
      })
      articleEvidenceID = articleEvidence.id
      const article = await payload.create({
        collection: 'scientificArticles', draft: true, user: author,
        data: {
          title: 'Synthetic evidence-gated article',
          slug: `v65-article-${suffix}`,
          summary: 'Synthetic local-only article workflow fixture.',
          body: 'No clinical guidance; synthetic test content only.',
          sources: [articleEvidence.id],
          claims: [{ claimId: 'synthetic-claim', evidenceId: 'synthetic-evidence', statement: 'Synthetic fixture only', source: articleEvidence.id, stance: 'supports' }],
          reviewStatus: 'in_review',
          visibility: 'draft',
        },
      })
      articleID = article.id
      const hiddenArticle = await payload.find({
        collection: 'scientificArticles', where: { slug: { equals: article.slug } }, limit: 1, overrideAccess: false,
      })
      expect(hiddenArticle.docs).toHaveLength(0)
      await expect(payload.update({
        collection: 'scientificArticles', id: article.id, draft: true, user: reviewer,
        data: { reviewStatus: 'approved', visibility: 'preview' },
      })).rejects.toThrow('تمام منابع مقاله باید پیش از تأیید، راستی‌آزمایی شده باشند.')

      await payload.update({
        collection: 'researchEvidence', id: articleEvidence.id, user: reviewer,
        data: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active', verificationNotes: 'Synthetic workflow source verified.' },
      })
      const articleReview = await payload.create({
        collection: 'contentReviews', user: reviewer,
        data: {
          scientificArticle: article.id,
          actor: reviewer.id,
          action: 'approved',
          summary: 'Synthetic local reviewer approval for integration coverage.',
        },
      })
      articleReviewID = articleReview.id
      const approvedArticle = await payload.find({
        collection: 'scientificArticles', where: { slug: { equals: article.slug } }, limit: 1, overrideAccess: false,
      })
      expect(approvedArticle.docs).toHaveLength(1)
      expect(approvedArticle.docs[0]?.reviewStatus).toBe('approved')
      expect(approvedArticle.docs[0]?.visibility).toBe('preview')

      await payload.update({
        collection: 'researchEvidence', id: articleEvidence.id, user: editor,
        data: { title: 'Synthetic evidence changed after article approval' },
      })
      const articleAfterEvidenceChange = await payload.find({
        collection: 'scientificArticles', where: { slug: { equals: article.slug } }, limit: 1, overrideAccess: false,
      })
      expect(articleAfterEvidenceChange.docs).toHaveLength(0)
      const invalidatedByEvidence = await payload.findByID({ collection: 'scientificArticles', id: article.id, overrideAccess: true })
      expect(invalidatedByEvidence.reviewStatus).toBe('in_review')
      expect(invalidatedByEvidence.visibility).toBe('draft')

      await payload.update({
        collection: 'researchEvidence', id: articleEvidence.id, user: reviewer,
        data: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active', verificationNotes: 'Synthetic source reverified after edit.' },
      })
      const articleReviewSecond = await payload.create({
        collection: 'contentReviews', user: reviewer,
        data: {
          scientificArticle: article.id,
          actor: reviewer.id,
          action: 'approved',
          summary: 'Synthetic second approval after source re-verification.',
        },
      })
      articleReviewSecondID = articleReviewSecond.id

      await payload.update({
        collection: 'scientificArticles', id: article.id, draft: true, user: editor,
        data: { title: 'Synthetic article changed after review' },
      })
      const articleAfterEdit = await payload.find({
        collection: 'scientificArticles', where: { slug: { equals: article.slug } }, limit: 1, overrideAccess: false,
      })
      expect(articleAfterEdit.docs).toHaveLength(0)

      const newsEvidence = await payload.create({
        collection: 'researchEvidence', user: editor,
        data: {
          title: 'Synthetic medical news evidence fixture',
          sourceType: 'public_health',
          sourceUrl: 'https://example.invalid/news-source',
          evidenceStatus: 'unverified',
        },
      })
      newsEvidenceID = newsEvidence.id
      const news = await payload.create({
        collection: 'medicalNews', draft: true, user: author,
        data: {
          title: 'Synthetic medical news workflow',
          slug: `v65-medical-news-${suffix}`,
          summary: 'Synthetic local-only news workflow fixture.',
          body: 'No clinical guidance; synthetic test content only.',
          newsType: 'public_health',
          sources: [newsEvidence.id],
          claims: [{ claimId: 'synthetic-claim', evidenceId: 'synthetic-evidence', statement: 'Synthetic fixture only', source: newsEvidence.id, stance: 'supports' }],
          reviewStatus: 'in_review',
          visibility: 'draft',
        },
      })
      newsID = news.id
      await expect(payload.update({
        collection: 'medicalNews', id: news.id, draft: true, user: reviewer,
        data: { reviewStatus: 'approved', visibility: 'preview' },
      })).rejects.toThrow('تمام منابع خبر باید پیش از تأیید، راستی‌آزمایی شده باشند.')
      await payload.update({
        collection: 'researchEvidence', id: newsEvidence.id, user: reviewer,
        data: { evidenceStatus: 'verified', correctionStatus: 'none', retractionStatus: 'active', verificationNotes: 'Synthetic local news source verified.' },
      })
      const newsReview = await payload.create({
        collection: 'contentReviews', user: reviewer,
        data: {
          medicalNews: news.id,
          actor: reviewer.id,
          action: 'approved',
          summary: 'Synthetic local reviewer approval for medical news workflow coverage.',
        },
      })
      newsReviewID = newsReview.id
      const approvedNews = await payload.find({
        collection: 'medicalNews', where: { slug: { equals: news.slug } }, limit: 1, overrideAccess: false,
      })
      expect(approvedNews.docs).toHaveLength(1)
      expect(approvedNews.docs[0]?.reviewStatus).toBe('approved')
      expect(approvedNews.docs[0]?.visibility).toBe('preview')
      await payload.update({
        collection: 'medicalNews', id: news.id, draft: true, user: editor,
        data: { title: 'Synthetic news changed in a draft after review' },
      })
      const newsAfterDraftEdit = await payload.find({
        collection: 'medicalNews', where: { slug: { equals: news.slug } }, limit: 1, overrideAccess: false,
      })
      expect(newsAfterDraftEdit.docs).toHaveLength(0)
      await payload.update({
        collection: 'medicalNews', id: news.id, draft: false, user: reviewer,
        data: { reviewStatus: 'approved', visibility: 'preview' },
      })
      await payload.update({
        collection: 'researchEvidence', id: newsEvidence.id, user: editor,
        data: { title: 'Synthetic news source materially edited after approval' },
      })
      const newsAfterEvidenceChange = await payload.find({
        collection: 'medicalNews', where: { slug: { equals: news.slug } }, limit: 1, overrideAccess: false,
      })
      expect(newsAfterEvidenceChange.docs).toHaveLength(0)
      const invalidatedNews = await payload.findByID({ collection: 'medicalNews', id: news.id, overrideAccess: true })
      expect(invalidatedNews.reviewStatus).toBe('in_review')
      expect(invalidatedNews.visibility).toBe('draft')
    } finally {
      if (newsReviewID !== undefined) await payload.delete({ collection: 'contentReviews', id: newsReviewID, overrideAccess: true })
      if (newsID !== undefined) await payload.delete({ collection: 'medicalNews', id: newsID, overrideAccess: true })
      if (newsEvidenceID !== undefined) await payload.delete({ collection: 'researchEvidence', id: newsEvidenceID, overrideAccess: true })
      if (articleReviewSecondID !== undefined) await payload.delete({ collection: 'contentReviews', id: articleReviewSecondID, overrideAccess: true })
      if (articleReviewID !== undefined) await payload.delete({ collection: 'contentReviews', id: articleReviewID, overrideAccess: true })
      if (articleID !== undefined) await payload.delete({ collection: 'scientificArticles', id: articleID, overrideAccess: true })
      if (articleEvidenceID !== undefined) await payload.delete({ collection: 'researchEvidence', id: articleEvidenceID, overrideAccess: true })
      if (reviewID !== undefined) await payload.delete({ collection: 'contentReviews', id: reviewID, overrideAccess: true })
      if (pageID !== undefined) await payload.delete({ collection: 'pages', id: pageID, overrideAccess: true })
      if (evidenceID !== undefined) await payload.delete({ collection: 'researchEvidence', id: evidenceID, overrideAccess: true })
      if (mediaID !== undefined) await payload.delete({ collection: 'media', id: mediaID, overrideAccess: true })
      if (uploadDir !== undefined) await rm(uploadDir, { recursive: true, force: true })
      for (const user of identities) await payload.delete({ collection: 'users', id: user.id, overrideAccess: true })
    }
    const finalCounts = {
      pages: (await payload.find({ collection: 'pages', limit: 1, overrideAccess: true })).totalDocs,
      users: (await payload.find({ collection: 'users', limit: 1, overrideAccess: true })).totalDocs,
      media: (await payload.find({ collection: 'media', limit: 1, overrideAccess: true })).totalDocs,
      researchEvidence: (await payload.find({ collection: 'researchEvidence', limit: 1, overrideAccess: true })).totalDocs,
      contentReviews: (await payload.find({ collection: 'contentReviews', limit: 1, overrideAccess: true })).totalDocs,
      scientificArticles: (await payload.find({ collection: 'scientificArticles', limit: 1, overrideAccess: true })).totalDocs,
      medicalNews: (await payload.find({ collection: 'medicalNews', limit: 1, overrideAccess: true })).totalDocs,
    }
    expect(finalCounts).toEqual(baselineCounts)
  }, 15_000)

  it('enforces navigation approval, internal routes, and taxonomy hierarchy', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const password = `V65-navigation-${Math.random().toString(36).slice(2)}-Aa9!`
    const [editor, reviewer] = await Promise.all((['editor', 'reviewer'] as const).map((role) => payload.create({
      collection: 'users',
      data: { email: `${role}-navigation-${suffix}@example.invalid`, password, role, ...(role === 'reviewer' ? { clinicalReviewAuthorized: true, clinicalCredentialReference: 'SYNTHETIC-QA-ONLY' } : {}) },
      draft: true,
      overrideAccess: true,
    })))
    let menuID: number | undefined
    let groupID: number | undefined
    let childID: number | undefined
    let rootTaxonomyID: number | undefined
    let childTaxonomyID: number | undefined
    try {
      const servicePage = await payload.find({
        collection: 'pages',
        where: { routePath: { equals: '/services/' } },
        limit: 1,
        overrideAccess: true,
      })
      expect(servicePage.docs).toHaveLength(1)

      const menu = await payload.create({
        collection: 'navigationMenus',
        user: editor,
        draft: false,
        data: { title: `V65 navigation ${suffix}`, slug: `v65-navigation-${suffix}`, placement: 'primary', status: 'draft' },
      })
      menuID = menu.id
      const group = await payload.create({
        collection: 'navigationMenuItems',
        user: editor,
        data: { menu: menu.id, label: 'خدمات آزمایشی', sortOrder: 0 },
      })
      groupID = group.id
      const child = await payload.create({
        collection: 'navigationMenuItems',
        user: editor,
        data: { menu: menu.id, parent: group.id, label: 'خدمات', routePath: '/services/', sortOrder: 0 },
      })
      childID = child.id
      await expect(payload.create({
        collection: 'navigationMenuItems',
        user: editor,
        data: { menu: menu.id, label: 'پیوند خارجی نامعتبر', routePath: 'https://example.invalid/', sortOrder: 1 },
      })).rejects.toThrow('مسیر آیتم باید یک مسیر محلی معتبر با slash پایانی باشد.')
      await expect(payload.update({
        collection: 'navigationMenuItems', id: group.id, user: editor,
        data: { parent: child.id },
      })).rejects.toThrow('چرخه در ساختار منو مجاز نیست.')

      await payload.update({
        collection: 'navigationMenus', id: menu.id, user: reviewer, draft: false,
        data: { status: 'published', reviewNotes: 'Synthetic local review fixture.' },
      })
      const publicMenu = await payload.find({
        collection: 'navigationMenus',
        where: { id: { equals: menu.id } },
        limit: 1,
        overrideAccess: false,
      })
      expect(publicMenu.docs).toHaveLength(1)
      expect(publicMenu.docs[0]?.status).toBe('published')

      await payload.update({
        collection: 'navigationMenus', id: menu.id, user: editor, draft: true,
        data: { title: `V65 edited navigation ${suffix}` },
      })
      const withdrawnMenu = await payload.find({ collection: 'navigationMenus', where: { id: { equals: menu.id } }, limit: 1, overrideAccess: false })
      expect(withdrawnMenu.docs).toHaveLength(0)
      await payload.update({
        collection: 'navigationMenus', id: menu.id, user: reviewer, draft: false,
        data: { status: 'published' },
      })

      await payload.update({
        collection: 'navigationMenuItems', id: child.id, user: editor,
        data: { label: 'خدمات تغییرکرده' },
      })
      const invalidatedMenu = await payload.findByID({ collection: 'navigationMenus', id: menu.id, overrideAccess: true })
      expect(invalidatedMenu.status).toBe('draft')

      const root = await payload.create({
        collection: 'taxonomies', user: editor, draft: false,
        data: { title: `خدمات ${suffix}`, slug: `v65-service-${suffix}`, taxonomyType: 'service', status: 'draft' },
      })
      rootTaxonomyID = root.id
      const childTaxonomy = await payload.create({
        collection: 'taxonomies', user: editor, draft: false,
        data: { title: `مراقبت ${suffix}`, slug: `v65-care-${suffix}`, taxonomyType: 'service', parent: root.id, status: 'draft' },
      })
      childTaxonomyID = childTaxonomy.id
      await expect(payload.create({
        collection: 'taxonomies', user: editor, draft: false,
        data: { title: `مقاله ${suffix}`, slug: `v65-article-${suffix}`, taxonomyType: 'article', parent: root.id, status: 'draft' },
      })).rejects.toThrow('والد و فرزند باید از یک نوع taxonomy باشند.')
      await expect(payload.update({
        collection: 'taxonomies', id: root.id, user: editor, draft: false,
        data: { parent: childTaxonomy.id },
      })).rejects.toThrow('چرخه در سلسله‌مراتب taxonomy مجاز نیست.')
      await payload.update({
        collection: 'taxonomies', id: root.id, user: reviewer, draft: false,
        data: { status: 'published', reviewNotes: 'Synthetic local review fixture.' },
      })
      const publicTaxonomy = await payload.find({
        collection: 'taxonomies',
        where: { id: { equals: root.id } },
        limit: 1,
        overrideAccess: false,
      })
      expect(publicTaxonomy.docs).toHaveLength(1)
      expect(publicTaxonomy.docs[0]?.status).toBe('published')
      await payload.update({
        collection: 'taxonomies', id: childTaxonomy.id, user: reviewer, draft: false,
        data: { status: 'published' },
      })
      await payload.update({
        collection: 'taxonomies', id: root.id, user: editor, draft: true,
        data: { description: 'Synthetic taxonomy edit after approval.' },
      })
      const withdrawnTaxonomies = await payload.find({
        collection: 'taxonomies', where: { id: { in: [root.id, childTaxonomy.id] } }, limit: 10, overrideAccess: false,
      })
      expect(withdrawnTaxonomies.docs).toHaveLength(0)
    } finally {
      if (childID !== undefined) await payload.delete({ collection: 'navigationMenuItems', id: childID, overrideAccess: true })
      if (groupID !== undefined) await payload.delete({ collection: 'navigationMenuItems', id: groupID, overrideAccess: true })
      if (menuID !== undefined) await payload.delete({ collection: 'navigationMenus', id: menuID, overrideAccess: true })
      if (childTaxonomyID !== undefined) await payload.delete({ collection: 'taxonomies', id: childTaxonomyID, overrideAccess: true })
      if (rootTaxonomyID !== undefined) await payload.delete({ collection: 'taxonomies', id: rootTaxonomyID, overrideAccess: true })
      await payload.delete({ collection: 'users', id: editor.id, overrideAccess: true })
      await payload.delete({ collection: 'users', id: reviewer.id, overrideAccess: true })
    }
  }, 15_000)
})
