import type { CollectionConfig, Where } from 'payload'
import { isLegacySource, legacyRoute, validLegacySlots } from '../legacy/spec'
import { withdrawApprovedVersion } from '../access/withdraw-approved-version'
import { requireReviewedEntities } from '../access/reviewed-entities'
import { isManagedPagePath } from '../utils/route-path'
import { privateEditorialRead } from '../access/editorial-read'

const publicPageFilter: Where = {
  and: [
    { visibility: { equals: 'preview' } },
    { reviewStatus: { equals: 'approved' } },
  ],
}

function roleOf(req: { user?: unknown }): string | undefined {
  return (req.user as { role?: string } | null)?.role
}

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'صفحه', plural: 'صفحات' },
  admin: {
    useAsTitle: 'title', defaultColumns: ['title', 'routePath', 'visibility', 'updatedAt'],
    preview: (doc) => typeof doc.routePath === 'string' && /^\/(?:[A-Za-z0-9_-]+\/)*$/.test(doc.routePath)
      ? `/draft-preview${doc.routePath}` : null,
  },
  access: {
    create: ({ req }) => ['administrator', 'editor', 'author'].includes(roleOf(req) ?? ''),
    read: privateEditorialRead(publicPageFilter),
    update: ({ req }) => {
      if (!req.user) return false
      const role = roleOf(req)
      if (['administrator', 'editor', 'reviewer'].includes(role ?? '')) return true
      return role === 'author' ? { createdBy: { equals: req.user.id } } : false
    },
    delete: ({ req }) => roleOf(req) === 'administrator',
  },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      const role = roleOf(req)
      const materialFields = ['title', 'slug', 'routePath', 'body', 'seoTitle', 'seoDescription', 'canonicalPath', 'taxonomies', 'textSlots', 'entities']
      if (operation === 'update' && originalDoc?.reviewStatus === 'approved' && ['administrator', 'editor'].includes(role ?? '') && materialFields.some((key) => key in data && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]))) {
        data.reviewStatus = 'in_review'
        data.visibility = 'draft'
      }
      if (operation === 'update') {
        if ('createdBy' in data && String(data.createdBy?.id ?? data.createdBy) !== String(originalDoc?.createdBy?.id ?? originalDoc?.createdBy)) throw new Error('نویسندهٔ صفحه قابل تغییر نیست.')
        for (const key of ['sourcePath', 'sourceSha256']) {
          if (key in data && data[key] !== originalDoc?.[key]) throw new Error('مشخصات منبع صفحه پس از ایجاد تغییر نمی‌کند.')
        }
        if (isLegacySource(originalDoc?.sourcePath)) {
          for (const key of ['routePath', 'body']) {
            if (key in data && data[key] !== originalDoc?.[key]) throw new Error('مسیر و متن پایهٔ صفحهٔ قدیمی ثابت‌اند؛ متن را در بخش‌های قابل ویرایش تغییر دهید.')
          }
        }
      }
      const nextVisibility = data.visibility ?? originalDoc?.visibility ?? 'draft'
      const nextReviewStatus = data.reviewStatus ?? originalDoc?.reviewStatus ?? 'draft'
      const sourcePath = data.sourcePath ?? originalDoc?.sourcePath
      if (isLegacySource(sourcePath)) {
        const spec = legacyRoute(data.routePath ?? originalDoc?.routePath)
        const sha256 = data.sourceSha256 ?? originalDoc?.sourceSha256
        if (!spec || spec.sourcePath !== sourcePath || spec.sha256 !== sha256) throw new Error('منبع صفحه با manifest تأییدشده مطابقت ندارد.')
        const slots = data.textSlots ?? originalDoc?.textSlots
        if (('textSlots' in data || nextReviewStatus === 'approved') && !validLegacySlots(spec, slots)) {
          throw new Error('بخش‌های متن صفحه باید کامل و مطابق manifest باشند.')
        }
      } else if (data.textSlots?.length) {
        throw new Error('بخش‌های قالب فقط برای صفحات واردشده مجازند.')
      }

      if (role === 'author') {
        if (nextVisibility !== 'draft') throw new Error('نویسنده فقط می‌تواند پیش‌نویس بسازد یا برای بازبینی بفرستد.')
        if (!['draft', 'in_review'].includes(nextReviewStatus)) throw new Error('تأیید یا بازگرداندن محتوا فقط برای بازبین مجاز است.')
        if (originalDoc?.reviewStatus === 'approved') throw new Error('ویرایش محتوای تأییدشده باید با نقش ویراستار انجام شود.')
      }
      const reviewerEditable = ['reviewStatus', 'reviewNotes', 'visibility', 'updatedAt']
      const reviewerChangedContent = Object.keys(data).some((key) => !reviewerEditable.includes(key) && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]))
      if (role === 'reviewer' && reviewerChangedContent) {
        throw new Error('بازبین فقط می‌تواند نتیجه و یادداشت بازبینی را تغییر دهد.')
      }
      if (role === 'reviewer' && data.visibility !== undefined && data.visibility !== 'draft' && data.visibility !== 'preview') {
        throw new Error('وضعیت نمایش صفحه معتبر نیست.')
      }
      if (nextReviewStatus === 'approved' && !['administrator', 'reviewer'].includes(role ?? '')) {
        throw new Error('تأیید محتوا فقط برای بازبین یا مدیر مجاز است.')
      }
      if (nextReviewStatus === 'approved') await requireReviewedEntities(req, data.entities ?? originalDoc?.entities)
      if (nextReviewStatus === 'needs_revision' && !['administrator', 'reviewer'].includes(role ?? '')) {
        throw new Error('بازگرداندن محتوا فقط برای بازبین یا مدیر مجاز است.')
      }
      if (nextVisibility === 'preview' && nextReviewStatus !== 'approved') {
        throw new Error('صفحه فقط پس از تأیید بازبین قابل پیش‌نمایش است.')
      }
      if (operation === 'create' && req.user) data.createdBy = req.user.id
      return data
    }],
    afterChange: [async (change) => {
      await withdrawApprovedVersion('pages', change)
      return change.doc
    }],
  },
  fields: [
    { name: 'title', label: 'عنوان', type: 'text', required: true, localized: false },
    { name: 'slug', label: 'شناسه مسیر', type: 'text', required: true, unique: true, index: true },
    {
      name: 'routePath',
      label: 'مسیر صفحه',
      type: 'text',
      unique: true,
      index: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string' || value.length === 0) return true
        if (!isManagedPagePath(value)) {
          return 'مسیر باید محلی، دارای اسلش پایانی و خارج از مسیرهای رزروشده باشد.'
        }
        return true
      },
    },
    { name: 'sourcePath', label: 'فایل منبع محلی', type: 'text', admin: { readOnly: true } },
    {
      name: 'sourceSha256',
      label: 'SHA-256 منبع',
      type: 'text',
      admin: { readOnly: true },
      validate: (value: unknown) => typeof value !== 'string' || value.length === 0 || /^[a-f0-9]{64}$/i.test(value) || 'SHA-256 باید ۶۴ رقم هگزادسیمال باشد.',
    },
    {
      name: 'createdBy',
      label: 'نویسنده',
      type: 'relationship',
      relationTo: 'users',
      admin: { readOnly: true },
    },
    { name: 'body', label: 'متن صفحه', type: 'textarea', required: true, admin: { condition: (data) => !isLegacySource(data?.sourcePath) } },
    {
      name: 'textSlots', label: 'متن بخش‌های قالب قدیمی', type: 'array',
      admin: { condition: (data) => isLegacySource(data?.sourcePath), initCollapsed: true, isSortable: false },
      fields: [
        { name: 'key', label: 'شناسهٔ بخش', type: 'text', required: true, admin: { readOnly: true } },
        { name: 'text', label: 'متن', type: 'textarea', required: true, maxLength: 10000 },
      ],
    },
    { name: 'seoTitle', label: 'عنوان سئو', type: 'text', maxLength: 70 },
    { name: 'seoDescription', label: 'توضیحات سئو', type: 'textarea', maxLength: 160 },
    { name: 'taxonomies', label: 'دسته‌بندی‌ها و موضوعات', type: 'relationship', relationTo: 'taxonomies', hasMany: true },
    { name: 'entities', label: 'موجودیت‌های مرتبط', type: 'relationship', relationTo: 'medicalEntities', hasMany: true },
    {
      name: 'reviewStatus',
      label: 'وضعیت بازبینی',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'پیش‌نویس', value: 'draft' },
        { label: 'در انتظار بازبینی', value: 'in_review' },
        { label: 'تأییدشده', value: 'approved' },
        { label: 'نیازمند اصلاح', value: 'needs_revision' },
      ],
    },
    { name: 'reviewNotes', label: 'یادداشت بازبینی', type: 'textarea' },
    {
      name: 'canonicalPath',
      label: 'مسیر canonical',
      type: 'text',
      validate: (value: unknown) => {
        if (typeof value !== 'string' || value.length === 0) return true
        if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || /[\u0000-\u0020?#]/.test(value) || /%(?:00|0a|0d|2f|5c)/i.test(value)) {
          return 'Canonical باید یک مسیر محلی معتبر با / آغاز شود.'
        }
        return true
      },
    },
    {
      name: 'visibility',
      label: 'نمایش',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
      { label: 'پیش‌نویس', value: 'draft' },
      { label: 'پیش‌نمایش خصوصی', value: 'preview' },
      ],
    },
  ],
  versions: { drafts: true },
}





