import type { CollectionConfig } from 'payload'
import { hasRole } from '../access/roles'

export const ContentReviews: CollectionConfig = {
  slug: 'contentReviews',
  labels: { singular: 'بازبینی محتوا', plural: 'بازبینی‌های محتوا' },
  admin: { useAsTitle: 'action', defaultColumns: ['page', 'scientificArticle', 'medicalNews', 'action', 'actor', 'createdAt'] },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'reviewer']),
    read: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']),
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'page', label: 'صفحه', type: 'relationship', relationTo: 'pages', index: true },
    { name: 'scientificArticle', label: 'مقالهٔ علمی', type: 'relationship', relationTo: 'scientificArticles', index: true },
    { name: 'medicalNews', label: 'خبر پزشکی', type: 'relationship', relationTo: 'medicalNews', index: true },
    {
      name: 'action',
      label: 'نتیجهٔ بازبینی',
      type: 'select',
      required: true,
      options: [
        { label: 'تأیید', value: 'approved' },
        { label: 'نیازمند اصلاح', value: 'needs_revision' },
        { label: 'رد', value: 'rejected' },
      ],
    },
    { name: 'actor', label: 'بازبین', type: 'relationship', relationTo: 'users', required: true, admin: { readOnly: true } },
    { name: 'summary', label: 'خلاصهٔ تصمیم', type: 'textarea', required: true },
    { name: 'evidence', label: 'منابع پیوست', type: 'relationship', relationTo: 'researchEvidence', hasMany: true },
  ],
  hooks: {
    beforeChange: [({ data, operation, req }) => {
      if (operation !== 'create') throw new Error('گزارش بازبینی تغییرناپذیر است؛ برای تصمیم تازه رکورد جدید بسازید.')
      if (!hasRole(req, ['administrator', 'reviewer'])) throw new Error('ثبت بازبینی فقط برای بازبین یا مدیر مجاز است.')
      const hasPage = data.page !== undefined && data.page !== null
      const hasArticle = data.scientificArticle !== undefined && data.scientificArticle !== null
      const hasMedicalNews = data.medicalNews !== undefined && data.medicalNews !== null
      if ([hasPage, hasArticle, hasMedicalNews].filter(Boolean).length !== 1) throw new Error('هر گزارش بازبینی باید دقیقاً به یک صفحه، مقاله یا خبر پزشکی متصل باشد.')
      if (req.user) data.actor = req.user.id
      return data
    }],
    afterChange: [async ({ doc, req }) => {
      const approved = doc.action === 'approved'
      const target = doc.scientificArticle ?? doc.medicalNews ?? doc.page
      const targetID = typeof target === 'object' && target !== null ? target.id : target
      if (doc.medicalNews !== undefined && doc.medicalNews !== null) {
        await req.payload.update({
          collection: 'medicalNews',
          id: targetID,
          data: {
            reviewStatus: approved ? 'approved' : 'needs_revision',
            visibility: approved ? 'preview' : 'draft',
            reviewNotes: doc.summary,
          },
          draft: !approved,
          overrideAccess: true,
          user: req.user,
          req,
        })
      } else if (doc.scientificArticle !== undefined && doc.scientificArticle !== null) {
        await req.payload.update({
          collection: 'scientificArticles',
          id: targetID,
          data: {
            reviewStatus: approved ? 'approved' : 'needs_revision',
            visibility: approved ? 'preview' : 'draft',
            reviewNotes: doc.summary,
          },
          draft: !approved,
          overrideAccess: true,
          user: req.user,
          req,
        })
      } else {
        await req.payload.update({
          collection: 'pages',
          id: targetID,
          data: {
            reviewStatus: approved ? 'approved' : 'needs_revision',
            visibility: approved ? 'preview' : 'draft',
            reviewNotes: doc.summary,
          },
          draft: !approved,
          overrideAccess: true,
          user: req.user,
          req,
        })
      }
      return doc
    }],
  },
}

