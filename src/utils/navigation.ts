import type { Payload } from 'payload'
import { publicRoutePath } from './route-path'
import { validMenuTree } from './menu-tree'

type MenuItem = {
  id: number | string
  menu?: number | string | { id?: number | string }
  parent?: number | string | { id?: number | string } | null
  label?: string | null
  routePath?: string | null
  sortOrder?: number | null
}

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

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] as string)
}

function renderMenuItems(items: MenuItem[], currentRoute: string): string {
  const byParent = new Map<string, MenuItem[]>()
  for (const item of items) {
    const key = String(relationID(item.parent) ?? '')
    byParent.set(key, [...(byParent.get(key) ?? []), item])
  }
  for (const siblings of byParent.values()) {
    siblings.sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0) || String(left.id).localeCompare(String(right.id)))
  }

  const render = (parentID?: number | string, ancestors = new Set<string>()): string => {
    const siblings = byParent.get(String(parentID ?? '')) ?? []
    return siblings.map((item) => {
      const id = String(item.id)
      const label = typeof item.label === 'string' ? escapeHtml(item.label) : ''
      if (!label || ancestors.has(id)) return ''
      const children = byParent.get(id) ?? []
      if (!children.length) {
        if (!validRoutePath(item.routePath)) return ''
        const current = publicRoutePath(item.routePath) === publicRoutePath(currentRoute) ? ' aria-current="page"' : ''
        return `<a href="${escapeHtml(publicRoutePath(item.routePath))}"${current}>${label}</a>`
      }
      const next = new Set(ancestors)
      next.add(id)
      const parentLink = validRoutePath(item.routePath)
        ? `<a href="${escapeHtml(publicRoutePath(item.routePath))}"${publicRoutePath(item.routePath) === publicRoutePath(currentRoute) ? ' aria-current="page"' : ''}>${label}</a>`
        : ''
      return `<details><summary>${label}</summary><div class="dropdown">${parentLink}${render(item.id, next)}</div></details>`
    }).join('')
  }

  return render()
}

export async function renderPublishedPrimaryNavigation(payload: Payload, html: string, currentRoute: string): Promise<string> {
  for (const placement of ['primary', 'footer', 'utility'] as const) {
   try {
    const menuResult = await payload.find({
      collection: 'navigationMenus',
      where: { and: [{ placement: { equals: placement } }, { status: { equals: 'published' } }] },
      limit: 2,
      overrideAccess: true,
    })
    if (menuResult.docs.length > 1) throw new Error(`Multiple published ${placement} menus.`)
    const menu = menuResult.docs[0]
    if (!menu) continue

    const itemResult = await payload.find({
      collection: 'navigationMenuItems',
      where: { menu: { equals: menu.id } },
      limit: 500,
      sort: 'sortOrder',
      overrideAccess: true,
    })
    const items = itemResult.docs as unknown as MenuItem[]
    if (itemResult.hasNextPage || !validMenuTree(items)) continue
    const menuHtml = renderMenuItems(items, currentRoute)
    if (!menuHtml) continue

    if (placement === 'primary') {
      const navPattern = /(<nav\b(?=[^>]*aria-label=["']منوی اصلی["'])[^>]*>)[\s\S]*?(<\/nav>)/i
      html = html.replace(navPattern, (_match, opening: string, closing: string) => `${opening}${menuHtml}${closing}`)
    } else if (placement === 'footer') {
      const footerPattern = /(<footer\b[^>]*>)[\s\S]*?(<\/footer>)/i
      html = html.replace(footerPattern, (_match, opening: string, closing: string) => `${opening}<nav class="wrap cms-footer-nav" aria-label="منوی پاورقی">${menuHtml}</nav><p class="notice">نسخه نمایشی خصوصی — اطلاعات نیازمند تأیید نهایی هستند.</p>${closing}`)
    } else {
      const utility = `<nav class="wrap cms-utility-nav" aria-label="دسترسی‌های کمکی">${menuHtml}</nav>`
      html = html.replace(/<\/header>/i, () => `${utility}</header>`)
    }
   } catch (error) {
    console.error(`CMS ${placement} navigation lookup failed; preserving its static navigation.`, error)
   }
  }
  return html
}
