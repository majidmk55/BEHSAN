import { isDisplayableEvidence } from '../utils/evidence-policy'
import type { CollectionConfig, Where } from 'payload'
import { hasRole, roleOf } from '../access/roles'
import { withdrawApprovedVersion } from '../access/withdraw-approved-version'
import { requireReviewedEntities } from '../access/reviewed-entities'
import { requireReviewedVisuals } from '../access/reviewed-visuals'
import { claimFields, requireClaimEvidence } from '../access/claim-evidence'
import { requireClinicalReviewer } from '../access/clinical-review'
import { privateEditorialRead } from '../access/editorial-read'

const publicNewsFilter: Where = {
  and: [
    { visibility: { equals: 'preview' } },
    { reviewStatus: { equals: 'approved' } },
  ],
}

function relationIDs(value: unknown): (number | string)[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (typeof item === 'number' || typeof item === 'string') return [item]
    if (typeof item === 'object' && item !== null && 'id' in item) {
      const id = (item as { id?: unknown }).id
      return typeof id === 'number' || typeof id === 'string' ? [id] : []
    }
    return []
  })
}

const materialFields = ['title', 'slug', 'summary', 'body', 'sources', 'claims', 'newsType', 'publishedAt', 'taxonomies', 'entities', 'visuals']

export const MedicalNews: CollectionConfig = {
  slug: 'medicalNews',
  labels: { singular: 'خبر پزشکی', plural: 'اخبار پزشکی' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'newsType', 'reviewStatus', 'visibility', 'updatedAt'],
    preview: (doc) => typeof doc.slug === 'string' && /^[A-Za-z0-9_-]+$/.test(doc.slug) ? `/draft-content/news/${doc.slug}` : null },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'editor', 'author']),
    read: privateEditorialRead(publicNewsFilter),
    update: ({ req }) => {
      if (!req.user) return false
      const role = roleOf(req)
      if (['administrator', 'editor', 'reviewer'].includes(role ?? '')) return true
      return role === 'author' ? { createdBy: { equals: req.user.id } } : false
    },
    delete: ({ req }) => hasRole(req, ['administrator']),
  },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      const role = roleOf(req)
      const changedContent = operation === 'update' && materialFields.some((key) => key in data && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]))
      if (changedContent && originalDoc?.reviewStatus === 'approved' && ['administrator', 'editor'].includes(role ?? '')) {
        data.reviewStatus = 'in_review'
        data.visibility = 'draft'
      }

      const nextVisibility = data.visibility ?? originalDoc?.visibility ?? 'draft'
      const nextReviewStatus = data.reviewStatus ?? originalDoc?.reviewStatus ?? 'draft'
      const reviewerEditable = ['reviewStatus', 'reviewNotes', 'visibility', 'updatedAt']
      const reviewerChangedContent = operation === 'update' && Object.keys(data).some((key) =>
        !reviewerEditable.includes(key) && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]),
      )
      if (role === 'reviewer' && reviewerChangedContent) throw new Error('بازبین فقط می‌تواند نتیجه و یادداشت بازبینی خبر را تغییر دهد.')
      if (role === 'author') {
        if (nextVisibility !== 'draft' || !['draft', 'in_review'].includes(nextReviewStatus)) {
          throw new Error('نویسنده فقط می‌تواند پیش‌نویس خبر بسازد یا برای بازبینی ارسال کند.')
        }
        if (originalDoc?.reviewStatus === 'approved') throw new Error('ویرایش خبر تأییدشده باید با نقش ویراستار انجام شود.')
      }
      if (role === 'reviewer' && data.visibility !== undefined && !['draft', 'preview'].includes(data.visibility)) {
        throw new Error('وضعیت نمایش خبر معتبر نیست.')
      }
      if (['approved', 'needs_revision'].includes(nextReviewStatus) && !hasRole(req, ['administrator', 'reviewer'])) {
        throw new Error('تصمیم نهایی خبر فقط برای بازبین یا مدیر مجاز است.')
      }
      if (nextVisibility === 'preview' && nextReviewStatus !== 'approved') {
        throw new Error('خبر فقط پس از تأیید بازبین قابل پیش‌نمایش است.')
      }
      if (nextReviewStatus === 'approved') {
        await requireClinicalReviewer(req)
        if (originalDoc?.reviewStatus !== 'approved' && req.user) data.clinicalReviewedBy = req.user.id
        await requireReviewedEntities(req, data.entities ?? originalDoc?.entities)
        await requireReviewedVisuals(req, data.visuals ?? originalDoc?.visuals)
        const sourceIDs = relationIDs(data.sources ?? originalDoc?.sources)
        if (sourceIDs.length === 0) throw new Error('برای تأیید خبر دست‌کم یک منبع علمی لازم است.')
        const evidence = await req.payload.find({
          collection: 'researchEvidence',
          where: { id: { in: sourceIDs } },
          limit: sourceIDs.length,
          overrideAccess: true,
        })
        if (evidence.docs.length !== sourceIDs.length || evidence.docs.some((source) => !isDisplayableEvidence(source))) {
          throw new Error('تمام منابع خبر باید پیش از تأیید، راستی‌آزمایی شده باشند.')
        }
        requireClaimEvidence(data.claims ?? originalDoc?.claims, sourceIDs)
      }
      if (operation === 'update' && 'createdBy' in data && String(data.createdBy?.id ?? data.createdBy) !== String(originalDoc?.createdBy?.id ?? originalDoc?.createdBy)) throw new Error('نویسندهٔ خبر قابل تغییر نیست.')
      if (operation === 'create' && req.user) data.createdBy = req.user.id
      return data
    }],
    afterChange: [async (change) => {
      await withdrawApprovedVersion('medicalNews', change)
      return change.doc
    }],
  },
  fields: [
    { name: 'title', label: 'عنوان خبر', type: 'text', required: true },
    { name: 'slug', label: 'شناسهٔ مسیر', type: 'text', required: true, unique: true, index: true },
    { name: 'summary', label: 'خلاصهٔ خبر', type: 'textarea', required: true, maxLength: 1200 },
    { name: 'body', label: 'متن خبر', type: 'textarea', required: true },
    {
      name: 'newsType', label: 'دستهٔ خبر', type: 'select', required: true, defaultValue: 'medical',
      options: [
        { label: 'خبر پزشکی', value: 'medical' },
        { label: 'خبر دارویی', value: 'pharmaceutical' },
        { label: 'سلامت عمومی', value: 'public_health' },
        { label: 'سیاست‌گذاری و مقررات', value: 'regulatory' },
      ],
    },
    { name: 'publishedAt', label: 'تاریخ رویداد/انتشار منبع', type: 'date' },
    { name: 'sources', label: 'منابع علمی راستی‌آزمایی‌شده', type: 'relationship', relationTo: 'researchEvidence', hasMany: true, required: true },
    claimFields,
    { name: 'taxonomies', label: 'دسته‌بندی‌ها و موضوعات', type: 'relationship', relationTo: 'taxonomies', hasMany: true },
    { name: 'entities', label: 'موجودیت‌های مرتبط', type: 'relationship', relationTo: 'medicalEntities', hasMany: true },
    { name: 'visuals', label: 'عناصر بصری بررسی‌شده', type: 'relationship', relationTo: 'structuredVisuals', hasMany: true },
    { name: 'createdBy', label: 'نویسنده', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'clinicalReviewedBy', label: 'بازبین پزشکی', type: 'relationship', relationTo: 'users', admin: { readOnly: true },
      access: { create: () => false, update: () => false } },
    {
      name: 'reviewStatus', label: 'وضعیت بازبینی', type: 'select', required: true, defaultValue: 'draft',
      options: [
        { label: 'پیش‌نویس', value: 'draft' },
        { label: 'در انتظار بازبینی', value: 'in_review' },
        { label: 'تأییدشده', value: 'approved' },
        { label: 'نیازمند اصلاح', value: 'needs_revision' },
      ],
    },
    { name: 'reviewNotes', label: 'یادداشت بازبینی', type: 'textarea' },
    {
      name: 'visibility', label: 'نمایش', type: 'select', required: true, defaultValue: 'draft',
      options: [
        { label: 'پیش‌نویس', value: 'draft' },
        { label: 'پیش‌نمایش خصوصی', value: 'preview' },
      ],
    },
  ],
  versions: { drafts: true },
}

