import type { CollectionConfig } from 'payload'
import { hasRole, roleOf } from '../access/roles'
import { invalidateMedicalEntities } from '../access/invalidate-medical-entities'
import { invalidateVisualSource } from '../access/reviewed-visuals'

export const ResearchEvidence: CollectionConfig = {
  slug: 'researchEvidence',
  labels: { singular: 'منبع پژوهشی', plural: 'منابع پژوهشی' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'evidenceStatus', 'sourceType', 'updatedAt'] },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']),
    read: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']),
    update: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']),
    delete: ({ req }) => hasRole(req, ['administrator']),
  },
  fields: [
    { name: 'title', label: 'عنوان منبع', type: 'text', required: true },
    {
      name: 'sourceType',
      label: 'نوع منبع',
      type: 'select',
      required: true,
      options: [
        { label: 'پژوهش داوری‌شده', value: 'peer_reviewed_study' },
        { label: 'راهنمای بالینی', value: 'clinical_guideline' },
        { label: 'مرجع سلامت عمومی', value: 'public_health' },
        { label: 'مرجع رسمی/قانونی', value: 'regulatory' },
        { label: 'سایر منابع', value: 'other' },
      ],
    },
    {
      name: 'sourceUrl',
      label: 'نشانی منبع',
      type: 'text',
      required: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string') return 'نشانی منبع لازم است.'
        try {
          const parsed = new URL(value)
          return parsed.protocol === 'https:' && !parsed.username && !parsed.password || 'فقط نشانی HTTPS معتبر مجاز است.'
        } catch {
          return 'نشانی HTTPS معتبر وارد کنید.'
        }
      },
    },
    { name: 'citation', label: 'مشخصات استناد', type: 'textarea' },
    { name: 'sourceKey', label: 'شناسه پایدار منبع', type: 'text' },
    { name: 'publisher', label: 'ناشر', type: 'text' },
    { name: 'authors', label: 'نویسندگان', type: 'textarea' },
    { name: 'pmid', label: 'شناسه PMID', type: 'text' },
    { name: 'studyDesign', label: 'طراحی مطالعه', type: 'select', options: [
      { label: 'مرور نظام‌مند', value: 'systematic_review' }, { label: 'کارآزمایی', value: 'trial' },
      { label: 'مشاهده‌ای', value: 'observational' }, { label: 'راهنما', value: 'guideline' },
      { label: 'گزارش خبری', value: 'news' }, { label: 'سایر', value: 'other' },
    ] },
    { name: 'population', label: 'جمعیت مطالعه', type: 'textarea' },
    { name: 'sampleSize', label: 'اندازه نمونه', type: 'number', min: 0 },
    { name: 'outcomes', label: 'پیامدها و مقادیر گزارش‌شده', type: 'textarea' },
    { name: 'numericEvidence', label: 'داده‌های عددی اصلی', type: 'array', fields: [
      { name: 'outcome', label: 'پیامد', type: 'text', required: true },
      { name: 'value', label: 'مقدار اصلی', type: 'number', required: true },
      { name: 'unit', label: 'واحد', type: 'text', required: true },
      { name: 'uncertainty', label: 'عدم قطعیت', type: 'text' },
    ] },
    { name: 'correctionStatus', label: 'وضعیت اصلاحیه', type: 'select', defaultValue: 'unknown', options: [
      { label: 'نامعلوم', value: 'unknown' }, { label: 'بدون اصلاحیه شناخته‌شده', value: 'none' }, { label: 'اصلاح‌شده', value: 'corrected' },
    ] },
    { name: 'retractionStatus', label: 'وضعیت پس‌گرفتن', type: 'select', defaultValue: 'unknown', options: [
      { label: 'نامعلوم', value: 'unknown' }, { label: 'پس‌گرفته نشده', value: 'active' }, { label: 'پس‌گرفته‌شده', value: 'retracted' },
    ] },
    { name: 'doi', label: 'DOI یا شناسه', type: 'text' },
    { name: 'publicationDate', label: 'تاریخ انتشار', type: 'date' },
    { name: 'summary', label: 'خلاصهٔ منبع', type: 'textarea' },
    { name: 'limitations', label: 'محدودیت‌ها و تعارض منافع', type: 'textarea' },
    {
      name: 'evidenceStatus',
      label: 'وضعیت راستی‌آزمایی',
      type: 'select',
      required: true,
      defaultValue: 'unverified',
      options: [
        { label: 'بررسی‌نشده', value: 'unverified' },
        { label: 'در انتظار بررسی', value: 'in_review' },
        { label: 'تأییدشده', value: 'verified' },
        { label: 'ردشده', value: 'rejected' },
      ],
    },
    { name: 'verificationNotes', label: 'یادداشت راستی‌آزمایی', type: 'textarea' },
    { name: 'verifiedBy', label: 'تأییدکننده', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'verifiedAt', label: 'زمان تأیید', type: 'date', admin: { readOnly: true } },
  ],
  hooks: {
    beforeChange: [({ data, operation, originalDoc, req }) => {
      const evidenceFields = ['title', 'sourceType', 'sourceUrl', 'citation', 'doi', 'publicationDate', 'summary', 'limitations', 'sourceKey', 'publisher', 'authors', 'pmid', 'studyDesign', 'population', 'sampleSize', 'outcomes', 'numericEvidence', 'correctionStatus', 'retractionStatus']
      const evidenceValue = (value: unknown) => JSON.stringify(value ?? null)
      const differs = (key: string) => key in data && evidenceValue(data[key]) !== evidenceValue(originalDoc?.[key])
      const reviewerChangedEvidence = roleOf(req) === 'reviewer' && operation === 'update' && evidenceFields.filter((key) => !['correctionStatus', 'retractionStatus'].includes(key)).some(differs)
      if (reviewerChangedEvidence) throw new Error('بازبین فقط می‌تواند وضعیت و یادداشت را تغییر دهد؛ ویرایش منبع نیازمند ویراستار است.')
      const changedEvidence = operation === 'update' && evidenceFields.some(differs)
      if (changedEvidence && ['administrator', 'editor'].includes(roleOf(req) ?? '') && originalDoc?.evidenceStatus === 'verified') {
        data.evidenceStatus = 'unverified'
        data.verifiedBy = null
        data.verifiedAt = null
      }
      const currentStatus = data.evidenceStatus ?? originalDoc?.evidenceStatus ?? 'unverified'
      if (currentStatus === 'verified' && (
        (data.retractionStatus ?? originalDoc?.retractionStatus) !== 'active' ||
        !['none', 'corrected'].includes(data.correctionStatus ?? originalDoc?.correctionStatus)
      )) {
        throw new Error('وضعیت اصلاحیه و پس‌گرفتن منبع باید پیش از تأیید بررسی شود.')
      }
      if (['verified', 'rejected'].includes(currentStatus) && !hasRole(req, ['administrator', 'reviewer'])) {
        throw new Error('راستی‌آزمایی نهایی منبع فقط برای بازبین یا مدیر مجاز است.')
      }
      if (req.user && currentStatus === 'verified') {
        data.verifiedBy = req.user.id
        data.verifiedAt = new Date().toISOString()
      }
      return data
    }],
    beforeDelete: [async ({ id, req }) => {
      for (const [collection, field] of [
        ['scientificArticles', 'sources'], ['medicalNews', 'sources'], ['medicalEntities', 'sources'],
        ['medicalEntities', 'relationships.evidence'], ['structuredVisuals', 'source'],
      ] as const) {
        const references = await req.payload.find({ collection, where: { [field]: { equals: id } }, limit: 1, overrideAccess: true, req })
        if (references.docs.length) throw new Error('منبع دارای ارجاع را نمی‌توان حذف کرد.')
      }
    }],
    afterChange: [async ({ doc, previousDoc, req }) => {
      if (previousDoc?.evidenceStatus === 'verified' && doc.evidenceStatus !== 'verified') {
        await invalidateMedicalEntities(req, 'source', doc.id)
        await invalidateVisualSource(req, doc.id)
        for (const collection of ['scientificArticles', 'medicalNews'] as const) {
          const dependentIDs: number[] = []
          let page = 1
          let hasNextPage = true
          while (hasNextPage) {
            const approvedItems = await req.payload.find({
              collection,
              where: { reviewStatus: { equals: 'approved' } },
              limit: 100,
              page,
              depth: 1,
              overrideAccess: true,
              req,
            })
            const dependentItems = approvedItems.docs.filter((item) =>
              Array.isArray(item.sources) && item.sources.some((source) => {
                const sourceID = typeof source === 'object' && source !== null ? source.id : source
                return String(sourceID) === String(doc.id)
              }),
            )
            dependentIDs.push(...dependentItems.map((item) => item.id))
            hasNextPage = approvedItems.hasNextPage
            page += 1
          }
          // Collect before changing the filtered result set, so later pages cannot be skipped.
          for (const id of dependentIDs) {
            await req.payload.update({
              collection,
              id,
              draft: false,
              data: { reviewStatus: 'in_review', visibility: 'draft', reviewNotes: 'منبع تأییدشده تغییر کرده است؛ بازبینی مجدد محتوا لازم است.' },
              overrideAccess: true,
              user: req.user,
              req,
            })
          }
        }
      }
      return doc
    }],
  },
}

