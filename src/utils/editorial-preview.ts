import { headers } from 'next/headers'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { hasRole } from '@/access/roles'

export type EditorialUser = NonNullable<Awaited<ReturnType<Payload['auth']>>['user']>

/** Fail closed for private editorial previews, including authentication failures. */
export async function editorialPreviewUser(requestHeaders?: Headers): Promise<EditorialUser | null> {
  const h = requestHeaders ?? await headers()
  if (!h.get('cookie') && !h.get('authorization')) return null
  try {
    const payload = await getPayload({ config: await config })
    const { user } = await payload.auth({ headers: h })
    return user?.collection === 'users' && hasRole({ user }, ['administrator', 'editor', 'reviewer', 'author']) ? user : null
  } catch {
    return null
  }
}
