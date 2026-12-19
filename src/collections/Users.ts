import type { CollectionConfig } from 'payload'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'کاربر', plural: 'کاربران' },
  admin: {
    useAsTitle: 'email',
  },
  access: {
    create: ({ req }) => Boolean(req.user && (req.user as { role?: string }).role === 'administrator'),
    read: ({ req }) => req.user
      ? (req.user as { role?: string }).role === 'administrator' ? true : { id: { equals: req.user.id } }
      : false,
    update: ({ req }) => Boolean(req.user && (req.user as { role?: string }).role === 'administrator'),
    delete: ({ req }) => Boolean(req.user && (req.user as { role?: string }).role === 'administrator'),
  },
  auth: true,
  hooks: {
    beforeDelete: [async ({ id, req }) => {
      for (const collection of ['scientificArticles', 'medicalNews'] as const) {
        const linked = await req.payload.find({ collection, where: { clinicalReviewedBy: { equals: id } }, limit: 1, overrideAccess: true, req })
        if (linked.docs.length) throw new Error('حساب بازبین دارای سابقه تأیید را حذف نکنید. دسترسی را لغو و سابقه را حفظ کنید.')
      }
    }],
    afterChange: [async ({ doc, previousDoc, operation, req }) => {
      if (operation === 'update' && previousDoc?.clinicalReviewAuthorized &&
        (!doc.clinicalReviewAuthorized || doc.clinicalCredentialReference !== previousDoc.clinicalCredentialReference || !['reviewer', 'administrator'].includes(doc.role))) {
        for (const collection of ['scientificArticles', 'medicalNews'] as const) {
          while (true) {
            const matches = await req.payload.find({ collection, where: { and: [
              { clinicalReviewedBy: { equals: doc.id } }, { reviewStatus: { equals: 'approved' } },
            ] }, limit: 100, overrideAccess: true, req })
            if (!matches.docs.length) break
            for (const item of matches.docs) await req.payload.update({ collection, id: item.id, draft: false,
              overrideAccess: true, req, data: { reviewStatus: 'in_review', visibility: 'draft',
                reviewNotes: 'صلاحیت بازبین تغییر کرده است. بازبینی پزشکی مجدد لازم است.' } })
          }
        }
      }
      return doc
    }],
  },
  fields: [
    { name: 'clinicalReviewAuthorized', label: 'صلاحیت بازبینی پزشکی احراز شده', type: 'checkbox', defaultValue: false,
      access: { create: ({ req }) => (req.user as { role?: string } | null)?.role === 'administrator',
        update: ({ req }) => (req.user as { role?: string } | null)?.role === 'administrator' } },
    { name: 'clinicalCredentialReference', label: 'مرجع داخلی احراز صلاحیت', type: 'text',
      access: { create: ({ req }) => (req.user as { role?: string } | null)?.role === 'administrator',
        update: ({ req }) => (req.user as { role?: string } | null)?.role === 'administrator' } },
    {
      name: 'role',
      label: 'نقش دسترسی',
      type: 'select',
      required: true,
      defaultValue: 'author',
      options: [
        { label: 'مدیر سامانه', value: 'administrator' },
        { label: 'ویراستار', value: 'editor' },
        { label: 'بازبین', value: 'reviewer' },
        { label: 'نویسنده', value: 'author' },
      ],
    },
  ],
}

