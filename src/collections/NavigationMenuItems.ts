import type { CollectionConfig } from 'payload'
import { validMenuTree } from '../utils/menu-tree'
import { hasRole, roleOf } from '../access/roles'

function relationID(value: unknown): number | string | undefined {
  if (typeof value === 'number' || typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' || typeof id === 'string') return id
  }
  return undefined
}

function validRoutePath(value: unknown): value is string {
  return typeof value === 'string'
    && value.startsWith('/')
    && !value.startsWith('//')
    && !value.includes('\\')
    && !/[\u0000-\u0020?#]/.test(value)
    && !/%(?:00|0a|0d|2f|5c)/i.test(value)
    && /^\/(?:[A-Za-z0-9_-]+\/)*$/.test(value)
}

export const NavigationMenuItems: CollectionConfig = {
  slug: 'navigationMenuItems',
  labels: { singular: 'آیتم منو', plural: 'آیتم‌های منو' },
  admin: { useAsTitle: 'label', defaultColumns: ['label', 'menu', 'parent', 'routePath', 'sortOrder'] },
  access: {
    create: ({ req }) => hasRole(req, ['administrator', 'editor']),
    read: ({ req }) => Boolean(req.user),
    update: ({ req }) => hasRole(req, ['administrator', 'editor']),
    delete: ({ req }) => roleOf(req) === 'administrator',
  },
  hooks: {
    beforeDelete: [async ({ id, req }) => {
      const children = await req.payload.find({ collection: 'navigationMenuItems',
        where: { parent: { equals: id } }, limit: 1, overrideAccess: true, req })
      if (children.docs.length) throw new Error('ابتدا زیرمنوها را منتقل یا حذف کنید.')
    }],
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      if (!hasRole(req, ['administrator', 'editor'])) throw new Error('ویرایش آیتم منو فقط برای ویراستار یا مدیر مجاز است.')
      const menuID = relationID(data.menu ?? originalDoc?.menu)
      const originalMenuID = relationID(originalDoc?.menu)
      if (operation === 'update' && originalMenuID !== undefined && String(menuID) !== String(originalMenuID)) {
        throw new Error('انتقال آیتم میان منوها مجاز نیست؛ آیتم را در منوی مقصد دوباره ایجاد کنید.')
      }
      const parentID = relationID(Object.hasOwn(data, 'parent') ? data.parent : originalDoc?.parent)
      const routePath = Object.hasOwn(data, 'routePath') ? data.routePath : originalDoc?.routePath
      if (!menuID) throw new Error('آیتم منو باید به یک منو متصل باشد.')
      if (routePath !== undefined && routePath !== null && routePath !== '' && !validRoutePath(routePath)) throw new Error('مسیر آیتم باید یک مسیر محلی معتبر با slash پایانی باشد.')
      if (routePath) {
        const page = await req.payload.find({
          collection: 'pages',
          where: { routePath: { equals: routePath } },
          limit: 1,
          overrideAccess: true,
          req,
        })
        if (!page.docs.length) throw new Error('مسیر آیتم باید به یکی از مسیرهای واردشدهٔ بهسان اشاره کند.')
      }

      if (parentID) {
        const currentID = operation === 'update' ? relationID(originalDoc?.id) : undefined
        if (currentID !== undefined && String(parentID) === String(currentID)) throw new Error('آیتم نمی‌تواند والد خودش باشد.')
        const parent = await req.payload.findByID({ collection: 'navigationMenuItems', id: parentID, overrideAccess: true, req })
        if (String(relationID(parent.menu)) !== String(menuID)) throw new Error('والد و فرزند باید به یک منو تعلق داشته باشند.')

        let depth = 2
        let ancestorID = relationID(parent.parent)
        const seen = new Set<string>([String(parentID)])
        while (ancestorID) {
          if (currentID !== undefined && String(ancestorID) === String(currentID)) throw new Error('چرخه در ساختار منو مجاز نیست.')
          const key = String(ancestorID)
          if (seen.has(key)) throw new Error('ساختار والدهای منو از پیش دارای چرخه است.')
          seen.add(key)
          const ancestor = await req.payload.findByID({ collection: 'navigationMenuItems', id: ancestorID, overrideAccess: true, req })
          if (String(relationID(ancestor.menu)) !== String(menuID)) throw new Error('زنجیرهٔ والدها باید متعلق به همان منو باشد.')
          ancestorID = relationID(ancestor.parent)
          depth += 1
          if (depth > 4) throw new Error('عمق منو حداکثر چهار سطح است.')
        }
        if (depth > 4) throw new Error('عمق منو حداکثر چهار سطح است.')
      }
      if (operation === 'update' && Object.hasOwn(data, 'parent') && String(parentID ?? '') !== String(relationID(originalDoc?.parent) ?? '')) {
        const snapshot = await req.payload.find({ collection: 'navigationMenuItems', where: { menu: { equals: menuID } }, limit: 500, depth: 0, overrideAccess: true, req })
        if (snapshot.hasNextPage || !snapshot.docs.some(item => String(item.id) === String(originalDoc?.id)) || !validMenuTree(snapshot.docs.map(item => String(item.id) === String(originalDoc?.id) ? { ...item, parent: parentID } : item))) {
          throw new Error('انتقال آیتم باعث ساختار نامعتبر یا عمق بیش از چهار سطح می‌شود.')
        }
      }
      return data
    }],
    afterChange: [async ({ doc, req }) => {
      const menuID = relationID(doc.menu)
      if (menuID) {
        const menu = await req.payload.findByID({ collection: 'navigationMenus', id: menuID, overrideAccess: true, req })
        if (menu.status === 'published') {
          await req.payload.update({
            collection: 'navigationMenus',
            id: menuID,
            data: { status: 'draft' },
            draft: false,
            overrideAccess: true,
            req,
          })
        }
      }
      return doc
    }],
    afterDelete: [async ({ doc, req }) => {
      const menuID = relationID(doc.menu)
      if (menuID) {
        const menu = await req.payload.findByID({ collection: 'navigationMenus', id: menuID, overrideAccess: true, req })
        if (menu.status === 'published') {
          await req.payload.update({
            collection: 'navigationMenus',
            id: menuID,
            data: { status: 'draft' },
            draft: false,
            overrideAccess: true,
            req,
          })
        }
      }
      return doc
    }],
  },
  fields: [
    { name: 'menu', label: 'منو', type: 'relationship', relationTo: 'navigationMenus', required: true, index: true },
    { name: 'parent', label: 'آیتم والد', type: 'relationship', relationTo: 'navigationMenuItems', index: true },
    { name: 'label', label: 'عنوان نمایشی', type: 'text', required: true, maxLength: 80 },
    { name: 'routePath', label: 'مسیر داخلی (برای گروه والد اختیاری)', type: 'text', index: true },
    { name: 'sortOrder', label: 'ترتیب', type: 'number', required: true, defaultValue: 0, min: 0, max: 10000, index: true },
  ],
}

