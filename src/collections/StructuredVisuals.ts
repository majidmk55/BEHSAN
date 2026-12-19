import { validVisualRows } from '../utils/visual-policy'
import { isDisplayableEvidence } from '../utils/evidence-policy'
import type { CollectionConfig } from 'payload'
import { hasRole, roleOf } from '../access/roles'
import { withdrawPublishedVersion } from '../access/withdraw-published-version'
import { withdrawVisualContent } from '../access/reviewed-visuals'

export const StructuredVisuals: CollectionConfig = {
  slug: 'structuredVisuals',
  labels: { singular: 'عنصر بصری', plural: 'عناصر بصری' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'kind', 'visualStatus', 'updatedAt'] },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'editor']), read: ({ req }) => !!req.user,
    update: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']), delete: ({ req }) => roleOf(req) === 'administrator',
  },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      const fields = ['title', 'kind', 'description', 'datasetId', 'population', 'period', 'units', 'limitations', 'uncertainty', 'transformation', 'source', 'rows', 'edges']
      const changed = fields.some((key) => key in data && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]))
      if (roleOf(req) === 'reviewer' && changed) throw new Error('بازبین فقط وضعیت و یادداشت را تغییر می‌دهد.')
      if (operation === 'update' && originalDoc?.visualStatus === 'reviewed' && changed) data.visualStatus = 'draft'
      const status = data.visualStatus ?? originalDoc?.visualStatus ?? 'draft'
      if (status === 'reviewed' && !hasRole(req, ['administrator', 'reviewer'])) throw new Error('تأیید تصویر فقط برای بازبین یا مدیر مجاز است.')
      const kind = data.kind ?? originalDoc?.kind
      const rows = data.rows ?? originalDoc?.rows ?? []
      const edges = data.edges ?? originalDoc?.edges ?? []
      const keys = new Set<string>()
      for (const row of rows) {
        if (!row.key || keys.has(row.key)) throw new Error('شناسه ردیف‌ها باید یکتا باشد.')
        keys.add(row.key)
        if (kind === 'bar_chart' && (!Number.isFinite(row.originalValue) || row.originalValue < 0)) throw new Error('مقدار اصلی نمودار باید عدد نامنفی باشد.')
      }
      if (edges.some((edge: { from: string; to: string }) => !keys.has(edge.from) || !keys.has(edge.to) || edge.from === edge.to)) throw new Error('دو سر رابطه باید به گره‌های متفاوت موجود اشاره کنند.')
      if (status === 'reviewed') {
        if (!validVisualRows(kind, rows, edges)) throw new Error('ساختار داده بصری نامعتبر است.')
        if (!rows.length) throw new Error('حداقل یک ردیف لازم است.')
        if (rows.length > 30) throw new Error('هر عنصر بصری حداکثر ۳۰ ردیف دارد.')
        if (['flowchart', 'concept_map'].includes(kind) && !edges.length) throw new Error('برای نمودار رابطه بین گره‌ها لازم است.')
        const source = data.source ?? originalDoc?.source
        const id = typeof source === 'object' && source ? source.id : source
        if (!id) throw new Error('منبع لازم است.')
        const evidence = await req.payload.findByID({ collection: 'researchEvidence', id, overrideAccess: true, req })
        if (!isDisplayableEvidence(evidence)) throw new Error('منبع باید راستی‌آزمایی شود.')
        if (kind === 'bar_chart' && ['datasetId', 'population', 'period', 'units', 'limitations', 'transformation'].some((key) => !(data[key] ?? originalDoc?.[key]))) {
          throw new Error('شناسه داده، جمعیت، دوره، واحد، محدودیت و سابقه تبدیل برای نمودار لازم است.')
        }
      }
      return data
    }],
    afterChange: [async (change) => {
      await withdrawPublishedVersion('structuredVisuals', change)
      if (change.operation === 'update' && change.previousDoc?.visualStatus === 'reviewed' && change.doc.visualStatus !== 'reviewed' && !change.context.withdrawingPublishedVersion) {
        await withdrawVisualContent(change.req, change.doc.id)
      }
      return change.doc
    }],
  },
  fields: [
    { name: 'title', label: 'عنوان', type: 'text', required: true },
    { name: 'kind', label: 'نوع', type: 'select', required: true, options: [
      { label: 'جدول', value: 'table' }, { label: 'نمودار میله‌ای', value: 'bar_chart' },
      { label: 'خط زمانی', value: 'timeline' }, { label: 'نمودار جریان', value: 'flowchart' }, { label: 'نقشه مفهومی', value: 'concept_map' },
    ] },
    { name: 'description', label: 'شرح و متن جایگزین', type: 'textarea', required: true },
    { name: 'source', label: 'منبع پژوهشی', type: 'relationship', relationTo: 'researchEvidence' },
    ...[['datasetId', 'شناسه داده'], ['population', 'جمعیت'], ['period', 'دوره اندازه‌گیری'], ['units', 'واحد']].map(([name, label]) => ({ name, label, type: 'text' as const })),
    ...[['limitations', 'محدودیت‌ها'], ['uncertainty', 'عدم قطعیت'], ['transformation', 'سابقه تبدیل']].map(([name, label]) => ({ name, label, type: 'textarea' as const })),
    { name: 'rows', label: 'ردیف‌ها یا گره‌ها', type: 'array', fields: [
      { name: 'key', label: 'شناسه', type: 'text', required: true }, { name: 'label', label: 'عنوان', type: 'text', required: true },
      { name: 'text', label: 'متن یا مقدار توضیحی', type: 'text' }, { name: 'originalValue', label: 'مقدار عددی اصلی', type: 'number' },
    ] },
    { name: 'edges', label: 'روابط گره‌ها', type: 'array', fields: [
      { name: 'from', label: 'از شناسه', type: 'text', required: true }, { name: 'to', label: 'به شناسه', type: 'text', required: true },
      { name: 'label', label: 'نوع ارتباط', type: 'text' },
    ] },
    { name: 'visualStatus', label: 'وضعیت بررسی', type: 'select', required: true, defaultValue: 'draft', options: [
      { label: 'پیش‌نویس', value: 'draft' }, { label: 'در انتظار بررسی', value: 'in_review' }, { label: 'بررسی‌شده', value: 'reviewed' },
    ] },
    { name: 'reviewNotes', label: 'یادداشت بازبینی', type: 'textarea' },
  ],
  versions: { drafts: true },
}

