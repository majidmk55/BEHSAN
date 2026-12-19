import { config as loadEnv } from 'dotenv'
import { legacyRoute } from '../legacy/spec'
loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(database.protocol) || database.hostname !== '127.0.0.1' || database.port !== '5443' || database.pathname !== '/behsan_v65') {
  throw new Error('Draft import requires the isolated BEHSAN V6.5 database.')
}
const edits: Record<string, { notes: string; slots: Record<string, string> }> = {
  '/services/post-discharge/': {
    notes: 'پیش‌نویس آموزشی؛ مبنای اولیه PMID:33155499 و PMID:35855092. اطلاعات خدمت و محدوده پوشش نیازمند تأیید کسب‌وکار است.',
    slots: {
      s0004: 'آشنایی با مراقبت پس از ترخیص',
      s0005: 'پس از خروج از بیمارستان، خانواده ممکن است برای هماهنگی مراقبت و پیگیری پرسش‌هایی داشته باشد. این صفحه موضوع‌های گفت‌وگو با تیم درمان را معرفی می‌کند؛ ارائه خدمت بهسان هنوز تأیید نشده است.',
      s0008: 'موضوع‌های گفت‌وگو پیش از بازگشت به خانه',
      s0009: 'برنامه مراقبتی', s0010: 'از تیم درمان بخواهید برنامه مکتوب و نیازهای فرد پس از ترخیص را توضیح دهد.',
      s0011: 'هماهنگی پیگیری', s0012: 'مشخص کنید برای پرسش‌های بعدی با چه کسی و از چه راهی تماس بگیرید.',
      s0013: 'نقش خانواده', s0014: 'اگر خانواده در مراقبت مشارکت دارد، درباره مسئولیت‌ها و حمایت مورد نیاز گفت‌وگو کنید.',
      s0015: 'پرسش‌های پیشنهادی', s0016: 'چه پیگیری‌هایی برنامه‌ریزی شده است؟ کدام تغییرات نیازمند تماس با تیم درمان است؟',
    },
  },
  '/services/elderly/': {
    notes: 'پیش‌نویس آموزشی؛ مبنای اولیه PMID:35855092. بازبینی پزشکی و تأیید ارائه خدمت لازم است.',
    slots: {
      s0004: 'آشنایی با نیازهای مراقبتی سالمندان',
      s0005: 'نیازهای هر سالمند با وضعیت سلامت، توانایی انجام کارهای روزمره و حمایت خانواده تفاوت دارد. برای برنامه‌ریزی، پرسش‌های خود را با تیم درمان مطرح کنید. ارائه خدمت بهسان هنوز تأیید نشده است.',
      s0008: 'پرسش‌هایی برای برنامه‌ریزی',
      s0009: 'کارهای روزمره', s0010: 'کدام کارها برای فرد دشوار است و در کدام کارها ترجیح می‌دهد مستقل بماند؟',
      s0011: 'هماهنگی مراقبت', s0012: 'چه کسی اطلاعات و برنامه پیگیری را میان خانواده و تیم درمان هماهنگ می‌کند؟',
      s0013: 'پشتیبانی خانواده', s0014: 'مراقبان درباره زمان، مسئولیت و کمک مورد نیاز خود گفت‌وگو کنند.',
      s0015: 'گفت‌وگو با تیم درمان', s0016: 'نیازها و ترجیحات فرد را یادداشت کنید و درباره گام‌های بعدی بپرسید.',
    },
  },
}
const { getPayload } = await import('payload')
const { default: config } = await import('../payload.config')
const payload = await getPayload({ config })
try {
  for (const [route, edit] of Object.entries(edits)) {
    const spec = legacyRoute(route)
    if (!spec) throw new Error(`Unknown route ${route}`)
    const result = await payload.find({ collection: 'pages', where: { routePath: { equals: route } }, draft: true, overrideAccess: true, limit: 1 })
    const page = result.docs[0]
    if (!page || page.reviewStatus !== 'draft' || page.visibility !== 'draft' || !page.textSlots) { console.log(`Preserved ${route}`); continue }
    const original = new Map(spec.slots.map((slot) => [slot.key, slot.sourceText]))
    if (page.textSlots.some((slot) => slot.text !== original.get(slot.key))) { console.log(`Preserved edited ${route}`); continue }
    for (const key of Object.keys(edit.slots)) if (!original.has(key)) throw new Error(`Unknown slot ${key}`)
    await payload.update({ collection: 'pages', id: page.id, draft: true, overrideAccess: true, data: {
      textSlots: page.textSlots.map((slot) => ({ ...slot, text: edit.slots[slot.key] ?? slot.text })), reviewNotes: edit.notes,
    } })
    console.log(`Updated unapproved draft ${route}`)
  }
} finally { await payload.db.destroy?.() }
