import type { CollectionConfig } from 'payload'
import { hasRole, roleOf } from '../access/roles'
import { withdrawPublishedVersion } from '../access/withdraw-published-version'
import { invalidateMedicalEntities } from '../access/invalidate-medical-entities'
import { withdrawEntityContent } from '../access/reviewed-entities'

function idOf(value: unknown): number | string | undefined {
  if (typeof value === 'number' || typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' || typeof id === 'string') return id
  }
  return undefined
}

export const MedicalEntities: CollectionConfig = {
  slug: 'medicalEntities',
  labels: { singular: 'موجودیت پزشکی', plural: 'موجودیت‌های پزشکی' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'entityType', 'entityStatus', 'stableId'] },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'editor', 'author']),
    read: ({ req }) => !!req.user,
    update: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']),
    delete: ({ req }) => roleOf(req) === 'administrator',
  },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      const role = roleOf(req)
      const fields = ['title', 'stableId', 'entityType', 'aliases', 'description', 'provenance', 'sources', 'relationships', 'taxonomies']
      const changed = fields.some((key) => key in data && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]))
      if (role === 'reviewer' && changed) throw new Error('بازبین فقط وضعیت و یادداشت را تغییر می‌دهد.')
      if (operation === 'update' && originalDoc?.entityStatus === 'reviewed' && changed) data.entityStatus = 'draft'
      if (operation === 'update' && data.stableId && data.stableId !== originalDoc?.stableId) throw new Error('شناسه پایدار قابل تغییر نیست.')
      const status = data.entityStatus ?? originalDoc?.entityStatus ?? 'draft'
      if (status === 'reviewed' && !hasRole(req, ['administrator', 'reviewer'])) throw new Error('تأیید موجودیت فقط برای بازبین یا مدیر مجاز است.')
      const relations = data.relationships ?? originalDoc?.relationships ?? []
      const seen = new Set<string>()
      for (const relation of relations) {
        const target = idOf(relation.target)
        if (target === undefined || String(target) === String(originalDoc?.id)) throw new Error('مقصد رابطه باید موجودیتی دیگر باشد.')
        const key = `${relation.relationType}:${target}`
        if (seen.has(key)) throw new Error('رابطه تکراری مجاز نیست.')
        seen.add(key)
        const evidence = idOf(relation.evidence)
        if (status === 'reviewed') {
          if (evidence === undefined) throw new Error('هر رابطه برای تأیید به منبع نیاز دارد.')
          const targetDoc = await req.payload.findByID({ collection: 'medicalEntities', id: target, draft: true, overrideAccess: true, req })
          const source = await req.payload.findByID({ collection: 'researchEvidence', id: evidence, overrideAccess: true, req })
          if (targetDoc.entityStatus !== 'reviewed' || source.evidenceStatus !== 'verified') throw new Error('مقصد و منبع رابطه باید پیش از تأیید راستی‌آزمایی شوند.')
        }
      }
      if (status === 'reviewed') {
        const sources = (data.sources ?? originalDoc?.sources ?? []).map(idOf).filter((id: unknown) => id !== undefined) as (number | string)[]
        if (!sources.length) throw new Error('برای تأیید موجودیت منبع لازم است.')
        const found = await req.payload.find({ collection: 'researchEvidence', where: { id: { in: sources } }, limit: sources.length, overrideAccess: true, req })
        if (found.docs.length !== sources.length || found.docs.some((source) => source.evidenceStatus !== 'verified')) throw new Error('منابع موجودیت باید راستی‌آزمایی شوند.')
      }
      return data
    }],
    afterChange: [async (change) => {
      await withdrawPublishedVersion('medicalEntities', change)
      if (change.operation === 'update' && change.previousDoc?.entityStatus === 'reviewed' && change.doc.entityStatus !== 'reviewed' && !change.context.withdrawingPublishedVersion) {
        await invalidateMedicalEntities(change.req, 'entity', change.doc.id)
        await withdrawEntityContent(change.req, change.doc.id)
      }
      return change.doc
    }],
  },
  fields: [
    { name: 'title', label: 'نام موجودیت', type: 'text', required: true },
    { name: 'stableId', label: 'شناسه پایدار', type: 'text', required: true, unique: true, index: true },
    { name: 'entityType', label: 'نوع موجودیت', type: 'select', required: true, index: true, options: [
      { label: 'بیماری', value: 'disease' }, { label: 'علامت', value: 'symptom' },
      { label: 'خدمت پرستاری', value: 'nursing_service' }, { label: 'اقدام مراقبتی', value: 'care_procedure' },
      { label: 'سازمان پزشکی', value: 'medical_organization' }, { label: 'متخصص', value: 'professional' },
      { label: 'دارو', value: 'drug' }, { label: 'تجهیزات پزشکی', value: 'device' },
      { label: 'نشریه علمی', value: 'publication' }, { label: 'مطالعه بالینی', value: 'clinical_study' },
      { label: 'آموزش بیمار', value: 'education_topic' }, { label: 'شرکت سلامت', value: 'healthcare_company' },
      { label: 'برند', value: 'brand' }, { label: 'محدوده جغرافیایی', value: 'geographic_area' },
    ] },
    { name: 'aliases', label: 'نام‌های فارسی دیگر', type: 'array', fields: [{ name: 'name', type: 'text', required: true }] },
    { name: 'description', label: 'شرح', type: 'textarea' },
    { name: 'provenance', label: 'منشأ و محدودیت', type: 'textarea' },
    { name: 'sources', label: 'منابع', type: 'relationship', relationTo: 'researchEvidence', hasMany: true },
    { name: 'taxonomies', label: 'دسته‌بندی‌ها', type: 'relationship', relationTo: 'taxonomies', hasMany: true },
    { name: 'relationships', label: 'روابط مستند', type: 'array', fields: [
      { name: 'relationType', type: 'select', required: true, options: ['related_to', 'part_of', 'associated_with', 'described_in', 'located_in'] },
      { name: 'target', type: 'relationship', relationTo: 'medicalEntities', required: true },
      { name: 'evidence', type: 'relationship', relationTo: 'researchEvidence' },
    ] },
    { name: 'entityStatus', label: 'وضعیت', type: 'select', required: true, defaultValue: 'draft', options: [
      { label: 'پیش‌نویس', value: 'draft' }, { label: 'در انتظار بررسی', value: 'in_review' }, { label: 'بررسی‌شده', value: 'reviewed' },
    ] },
    { name: 'reviewNotes', label: 'یادداشت بازبینی', type: 'textarea' },
  ],
  versions: { drafts: true },
}


