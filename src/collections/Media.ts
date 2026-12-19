import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import type { CollectionConfig, Where } from 'payload'
import { hasRole } from '../access/roles'

const publicRightsFilter: Where = { rightsStatus: { in: ['licensed', 'owned'] } }

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'رسانه', plural: 'رسانه‌ها' },
  access: {
    read: ({ req }) => req.user ? true : publicRightsFilter,
    create: ({ req }) => hasRole(req, ['administrator', 'editor', 'author']),
    update: ({ req }) => hasRole(req, ['administrator', 'editor']),
    delete: ({ req }) => hasRole(req, ['administrator']),
  },
  fields: [
    { name: 'alt', label: 'متن جایگزین', type: 'text', required: true },
    {
      name: 'rightsStatus',
      label: 'وضعیت حقوق رسانه',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'در انتظار بررسی', value: 'pending' },
        { label: 'دارای مجوز', value: 'licensed' },
        { label: 'تولید داخلی', value: 'owned' },
        { label: 'رد شده', value: 'rejected' },
      ],
    },
    { name: 'rightsEvidence', label: 'مدرک یا توضیح حقوق', type: 'textarea' },
    { name: 'rightsOwner', label: 'مالک رسانه', type: 'text' },
    { name: 'licenseName', label: 'نام مجوز', type: 'text' },
    { name: 'permittedUsage', label: 'دامنهٔ استفادهٔ مجاز', type: 'textarea' },
    {
      name: 'sourceUrl',
      label: 'نشانی منبع',
      type: 'text',
      validate: (value: unknown) => {
        if (typeof value !== 'string' || value.length === 0) return true
        try {
          const parsed = new URL(value)
          return parsed.protocol === 'https:' && !parsed.username && !parsed.password || 'فقط نشانی HTTPS معتبر مجاز است.'
        } catch { return 'نشانی HTTPS معتبر وارد کنید.' }
      },
    },
    { name: 'acquiredAt', label: 'تاریخ دریافت', type: 'date' },
    { name: 'rightsExpiresAt', label: 'پایان مجوز', type: 'date' },
    {
      name: 'assetSha256',
      label: 'SHA-256 فایل',
      type: 'text',
      admin: { readOnly: true },
      validate: (value: unknown) => typeof value !== 'string' || value.length === 0 || /^[a-f0-9]{64}$/i.test(value) || 'SHA-256 باید ۶۴ رقم هگزادسیمال باشد.',
    },
    { name: 'reviewedBy', label: 'بررسی‌کننده', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'rightsReviewedAt', label: 'زمان بررسی حقوق', type: 'date', admin: { readOnly: true } },
  ],
  upload: {
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      const uploadFile = req.file as { data?: Buffer; tempFilePath?: string } | undefined
      if (uploadFile) {
        const hash = createHash('sha256')
        if (uploadFile.data?.length) {
          hash.update(uploadFile.data)
        } else if (uploadFile.tempFilePath) {
          for await (const chunk of createReadStream(uploadFile.tempFilePath)) hash.update(chunk)
        } else {
          throw new Error('هش فایل رسانه قابل محاسبه نیست؛ فایل بدون هش ذخیره نمی‌شود.')
        }
        data.assetSha256 = hash.digest('hex')
      }
      const rightsFields = ['filename', 'mimeType', 'filesize', 'alt', 'rightsEvidence', 'rightsOwner', 'licenseName', 'permittedUsage', 'sourceUrl', 'acquiredAt', 'rightsExpiresAt']
      const changedAssetOrRights = operation === 'update' && rightsFields.some((key) => key in data && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]))
      if (changedAssetOrRights) {
        data.rightsStatus = 'pending'
        data.reviewedBy = null
        data.rightsReviewedAt = null
      }
      const rightsStatus = data.rightsStatus ?? originalDoc?.rightsStatus ?? 'pending'
      if (rightsStatus === 'licensed' && (!data.sourceUrl || !data.licenseName || !data.rightsEvidence)) {
        throw new Error('برای رسانهٔ دارای مجوز، نشانی منبع، نام مجوز و مدرک حقوق لازم است.')
      }
      if (rightsStatus === 'owned' && (!data.rightsOwner || !data.rightsEvidence)) {
        throw new Error('برای رسانهٔ تولید داخلی، مالکیت و مدرک آن باید ثبت شود.')
      }
      if (rightsStatus !== 'pending' && !hasRole(req, ['administrator', 'editor'])) {
        throw new Error('تأیید حقوق رسانه فقط برای ویراستار یا مدیر مجاز است.')
      }
      if ((rightsStatus === 'licensed' || rightsStatus === 'owned') && req.user) {
        data.reviewedBy = req.user.id
        data.rightsReviewedAt = new Date().toISOString()
      }
      return data
    }],
  },
}


