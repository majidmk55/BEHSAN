import config from '../src/payload.config'
import { getPayload } from 'payload'

const email = process.env.BEHSAN_V65_TEST_EMAIL
const password = process.env.BEHSAN_V65_TEST_PASSWORD
if (!email || !password) throw new Error('test identity environment is required')

const payload = await getPayload({ config: await config })
try {
  const existing = await payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1, overrideAccess: true })
  if (existing.docs.length === 0) {
    await payload.create({ collection: 'users', data: { email, password, role: 'administrator' }, overrideAccess: true, draft: true })
    console.log(JSON.stringify({ created: true, email }))
  } else {
    console.log(JSON.stringify({ created: false, email }))
  }
} finally {
  await payload.destroy()
}
