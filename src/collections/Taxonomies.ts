import type { CollectionConfig } from 'payload'
import { hasRole, roleOf } from '../access/roles'
import { withdrawPublishedVersion } from '../access/withdraw-published-version'

function relationID(value: unknown): number | string | undefined {
  if (typeof value === 'number' || typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' || typeof id === 'string') return id
  }
  return undefined
}

export const Taxonomies: CollectionConfig = {
  slug: 'taxonomies',
  labels: { singular: 'دسته‌بندی', plural: 'دسته‌بندی‌ها' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'slug', 'taxonomyType', 'parent', 'status'] },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'editor', 'author']),
    read: ({ req }) => req.user ? true : { status: { equals: 'published' } },
    update: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']),
    delete: ({ req }) => roleOf(req) === 'administrator',
  },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      const role = roleOf(req)
      const contentFields = ['title', 'slug', 'taxonomyType', 'parent', 'description']
      const reviewerChangedContent = Object.keys(data).some((key) =>
        !['status', 'reviewNotes', 'updatedAt'].includes(key) && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]),
      )
      if (role === 'reviewer' && reviewerChangedContent) throw new Error('بازبین فقط می‌تواند وضعیت و یادداشت taxonomy را تغییر دهد.')
      if (operation === 'update' && originalDoc?.status === 'published' && ['administrator', 'editor', 'author'].includes(role ?? '') && contentFields.some((key) => key in data)) {
        data.status = 'draft'
      }
      if (role === 'author' && (data.status ?? originalDoc?.status ?? 'draft') !== 'draft') throw new Error('نویسنده فقط می‌تواند taxonomy پیش‌نویس ایجاد کند.')
      const status = data.status ?? originalDoc?.status ?? 'draft'
      if (status === 'published' && !hasRole(req, ['administrator', 'reviewer'])) throw new Error('انتشار taxonomy فقط برای بازبین یا مدیر مجاز است.')

      const taxonomyType = data.taxonomyType ?? originalDoc?.taxonomyType
      if (operation === 'update' && data.taxonomyType && data.taxonomyType !== originalDoc?.taxonomyType) {
        const children = await req.payload.find({
          collection: 'taxonomies', where: { parent: { equals: originalDoc.id } }, limit: 1, draft: true, overrideAccess: true, req,
        })
        if (children.docs.length) throw new Error('نوع taxonomy دارای فرزند را نمی‌توان تغییر داد.')
      }
      const parentID = relationID(data.parent ?? originalDoc?.parent)
      if (parentID) {
        const currentID = operation === 'update' ? relationID(originalDoc?.id) : undefined
        if (currentID !== undefined && String(parentID) === String(currentID)) throw new Error('یک taxonomy نمی‌تواند والد خودش باشد.')
        const parent = await req.payload.findByID({ collection: 'taxonomies', id: parentID, draft: true, overrideAccess: true, req })
        if (parent.taxonomyType !== taxonomyType) throw new Error('والد و فرزند باید از یک نوع taxonomy باشند.')
        if (status === 'published' && parent.status !== 'published') throw new Error('پیش از تأیید فرزند، taxonomy والد باید تأیید شود.')
        let ancestorID = relationID(parent.parent)
        const seen = new Set<string>([String(parentID)])
        let depth = 2
        while (ancestorID) {
          if (currentID !== undefined && String(ancestorID) === String(currentID)) throw new Error('چرخه در سلسله‌مراتب taxonomy مجاز نیست.')
          const key = String(ancestorID)
          if (seen.has(key)) throw new Error('سلسله‌مراتب موجود دارای چرخه است.')
          seen.add(key)
          const ancestor = await req.payload.findByID({ collection: 'taxonomies', id: ancestorID, draft: true, overrideAccess: true, req })
          if (ancestor.taxonomyType !== taxonomyType) throw new Error('سلسله‌مراتب باید یک نوع taxonomy داشته باشد.')
          if (status === 'published' && ancestor.status !== 'published') throw new Error('تمام والدهای taxonomy باید پیش از فرزند تأیید شوند.')
          ancestorID = relationID(ancestor.parent)
          depth += 1
          if (depth > 6) throw new Error('عمق taxonomy حداکثر شش سطح است.')
        }
        if (depth > 6) throw new Error('عمق taxonomy حداکثر شش سطح است.')
      }
      return data
    }],
    beforeDelete: [async ({ id, req }) => {
      const children = await req.payload.find({
        collection: 'taxonomies', where: { parent: { equals: id } }, limit: 1, draft: true, overrideAccess: true, req,
      })
      if (children.docs.length) throw new Error('پیش از حذف taxonomy، فرزندان آن را حذف یا جابه‌جا کنید.')
    }],
    afterChange: [async (change) => {
      await withdrawPublishedVersion('taxonomies', change)
      if (change.operation === 'update' && change.previousDoc?.status === 'published' && change.doc.status !== 'published' && !change.context.withdrawingPublishedVersion) {
        while (true) {
          const children = await change.req.payload.find({
            collection: 'taxonomies', where: { and: [{ parent: { equals: change.doc.id } }, { status: { equals: 'published' } }] },
            limit: 100, overrideAccess: true, req: change.req,
          })
          if (!children.docs.length) break
          for (const child of children.docs) {
            await change.req.payload.update({
              collection: 'taxonomies', id: child.id, draft: false, overrideAccess: true, req: change.req,
              data: { status: 'draft', reviewNotes: 'والد taxonomy از تأیید خارج شده است؛ بازبینی مجدد لازم است.' },
            })
          }
        }
      }
      return change.doc
    }],
  },
  fields: [
    { name: 'title', label: 'عنوان', type: 'text', required: true },
    { name: 'slug', label: 'شناسه', type: 'text', required: true, unique: true, index: true },
    {
      name: 'taxonomyType', label: 'نوع taxonomy', type: 'select', required: true, index: true,
      options: [
        { label: 'خدمات', value: 'service' },
        { label: 'محتوا', value: 'content' },
        { label: 'مقاله', value: 'article' },
        { label: 'خبر پزشکی', value: 'medical_news' },
        { label: 'موضوع', value: 'topic' },
      ],
    },
    { name: 'parent', label: 'والد', type: 'relationship', relationTo: 'taxonomies', index: true },
    { name: 'description', label: 'توضیح', type: 'textarea' },
    {
      name: 'status', label: 'وضعیت', type: 'select', required: true, defaultValue: 'draft', index: true,
      options: [{ label: 'پیش‌نویس', value: 'draft' }, { label: 'منتشرشده', value: 'published' }],
    },
    { name: 'reviewNotes', label: 'یادداشت بازبینی', type: 'textarea' },
  ],
  versions: { drafts: true },
}

