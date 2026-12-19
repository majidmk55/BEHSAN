import type { CollectionConfig } from 'payload'
import { validMenuTree } from '../utils/menu-tree'
import { hasRole, roleOf } from '../access/roles'
import { withdrawPublishedVersion } from '../access/withdraw-published-version'

export const NavigationMenus: CollectionConfig = {
  slug: 'navigationMenus',
  labels: { singular: 'منو', plural: 'منوها' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'placement', 'status', 'updatedAt'] },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'editor']),
    read: ({ req }) => req.user ? true : { status: { equals: 'published' } },
    update: ({ req }) => hasRole(req, ['administrator', 'editor', 'reviewer']),
    delete: ({ req }) => roleOf(req) === 'administrator',
  },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      const role = roleOf(req)
      const editorialFields = ['title', 'slug', 'placement']
      const reviewerChangedContent = Object.keys(data).some((key) =>
        !['status', 'reviewNotes', 'updatedAt'].includes(key) && JSON.stringify(data[key]) !== JSON.stringify(originalDoc?.[key]),
      )
      if (role === 'reviewer' && reviewerChangedContent) throw new Error('بازبین فقط می‌تواند وضعیت و یادداشت منو را تغییر دهد.')
      if (operation === 'update' && originalDoc?.status === 'published' && ['administrator', 'editor'].includes(role ?? '') && editorialFields.some((key) => key in data)) {
        data.status = 'draft'
      }
      const status = data.status ?? originalDoc?.status ?? 'draft'
      if (status === 'published' && !hasRole(req, ['administrator', 'reviewer'])) {
        throw new Error('انتشار منو فقط برای بازبین یا مدیر مجاز است.')
      }
      if (status === 'published') {
        if (operation === 'create' || !originalDoc?.id) throw new Error('منو را ابتدا با آیتم‌ها ایجاد و سپس تأیید کنید.')
        const placement = data.placement ?? originalDoc.placement
        const existing = await req.payload.find({
          collection: 'navigationMenus',
          where: { and: [{ placement: { equals: placement } }, { status: { equals: 'published' } }, { id: { not_equals: originalDoc.id } }] },
          limit: 1,
          overrideAccess: true,
          req,
        })
        if (existing.docs.length) throw new Error('برای هر محل فقط یک منوی تأییدشده مجاز است.')
        const items = await req.payload.find({
          collection: 'navigationMenuItems', where: { menu: { equals: originalDoc.id } }, limit: 500, depth: 0, overrideAccess: true, req,
        })
        if (items.hasNextPage || !validMenuTree(items.docs)) throw new Error('ساختار منو برای تأیید معتبر نیست.')
      }
      if (operation === 'create' && !hasRole(req, ['administrator', 'editor'])) {
        throw new Error('ایجاد منو فقط برای ویراستار یا مدیر مجاز است.')
      }
      return data
    }],
    beforeDelete: [async ({ id, req }) => {
      const items = await req.payload.find({
        collection: 'navigationMenuItems', where: { menu: { equals: id } }, limit: 1, overrideAccess: true, req,
      })
      if (items.docs.length) throw new Error('پیش از حذف منو، آیتم‌های آن را حذف کنید.')
    }],
    afterChange: [async (change) => {
      await withdrawPublishedVersion('navigationMenus', change)
      return change.doc
    }],
  },
  fields: [
    { name: 'title', label: 'عنوان منو', type: 'text', required: true },
    { name: 'slug', label: 'شناسه', type: 'text', required: true, unique: true, index: true },
    {
      name: 'placement', label: 'محل نمایش', type: 'select', required: true,
      options: [
        { label: 'منوی اصلی', value: 'primary' },
        { label: 'پاورقی', value: 'footer' },
        { label: 'ابزارها', value: 'utility' },
      ],
    },
    {
      name: 'status', label: 'وضعیت', type: 'select', required: true, defaultValue: 'draft', index: true,
      options: [{ label: 'پیش‌نویس', value: 'draft' }, { label: 'منتشرشده', value: 'published' }],
    },
    { name: 'reviewNotes', label: 'یادداشت بازبینی', type: 'textarea' },
  ],
  versions: { drafts: true },
}

