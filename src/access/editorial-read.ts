import type { Access, Where } from 'payload'
import { hasRole, roleOf } from './roles'

export function editorialRead(publicFilter: Where): Access {
  return ({ req }) => {
    const role = roleOf(req)
    if (['administrator', 'editor', 'reviewer'].includes(role ?? '')) return true
    if (role === 'author' && req.user) return { or: [publicFilter, { createdBy: { equals: req.user.id } }] }
    return publicFilter
  }
}

/** Private editorial collections never expose preview records to anonymous API clients. */
export function privateEditorialRead(previewFilter: Where): Access {
  const read = editorialRead(previewFilter)
  return (args) => hasRole(args.req, ['administrator', 'editor', 'reviewer', 'author']) ? read(args) : false
}
