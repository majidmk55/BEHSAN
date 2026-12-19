import { config as loadEnv } from 'dotenv'
loadEnv()
const database = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(database.protocol) || database.hostname !== '127.0.0.1' || database.port !== '5443' || database.pathname !== '/behsan_v65') {
  throw new Error('Draft import requires the isolated BEHSAN V6.5 database.')
}

const entries = [
  {
    slug: 'hospital-to-home-older-adults-evidence',
    title: 'گذار سالمندان از بیمارستان به خانه؛ شواهد آموزش و حمایت',
    sourceTitle: 'The Effectiveness of Transition Interventions to Support Older Patients From Hospital to Home: A Systematic Scoping Review',
    pmid: '33155499', doi: '10.1177/0733464820968712',
    citation: "O’Donnell R et al. Journal of Applied Gerontology. 2021;40(11):1628–1636. PMID: 33155499.",
    summary: 'این مرور دامنه‌ای انواع مداخله برای گذار سالمندان از بیمارستان به خانه را بررسی می‌کند. نتیجه درباره کاهش بستری مجدد قطعی نبود.',
    body: '### پرسش پژوهش\nپس از ترخیص، چه نوع حمایت‌هایی برای کمک به سالمندان در مطالعات بررسی شده است؟ نویسندگان پژوهش‌هایی را گردآوری کردند که حمایت پیش و پس از ترخیص را توصیف می‌کردند.\n\n### یافته‌ها\nمرور، مداخلات آموزشی، هدف‌محور، ورزشی و حمایت اجتماعی را شناسایی کرد. آموزش و هدف‌گذاری با بهبود برخی پیامدهای سلامت و بهزیستی همراه بودند؛ اثر بر بستری مجدد روشن نبود.\n\n### محدودیت‌ها\nمطالعات از نظر نوع مداخله متفاوت بودند و تنها بخشی از آنها اجرای برنامه را بررسی کردند. این نتایج تضمین‌کننده نتیجه برای یک فرد یا یک مرکز نیستند. برنامه مراقبت باید با تیم درمان و شرایط فرد هماهنگ شود.\n\n### منبع\nO’Donnell و همکاران، ۲۰۲۱؛ PMID: 33155499. متن حاضر خلاصه پژوهشی است و پیش از انتشار به بازبینی پزشکی نیاز دارد.',
  },
  {
    slug: 'integrated-transitional-care-components',
    title: 'اجزای مراقبت هماهنگ پس از ترخیص سالمندان در پژوهش‌ها',
    sourceTitle: 'Integrated Care Components in Transitional Care Models from Hospital to Home for Frail Older Adults: A Systematic Review',
    pmid: '35855092', doi: '10.5334/ijic.6447',
    citation: 'Leithaus M et al. International Journal of Integrated Care. 2022;22(2):28. PMID: 35855092.',
    summary: 'این مرور نظام‌مند مدل‌های مراقبت انتقالی سالمندان دارای آسیب‌پذیری را از نظر اجزای هماهنگی مراقبت بررسی می‌کند.',
    body: '### موضوع مرور\nمراقبت انتقالی می‌تواند بخش‌هایی پیش از ترخیص و پس از آن داشته باشد. این مرور به مدل‌هایی پرداخت که هر دو بخش را برای سالمندان دارای آسیب‌پذیری توصیف کرده بودند.\n\n### چگونه بررسی شد؟\nنویسندگان چند پایگاه پژوهشی را جست‌وجو کردند و اجزای هماهنگی مراقبت را در مدل‌های گزارش‌شده بررسی کردند. تفاوت میان مدل‌ها تفسیر نتایج را دشوار می‌کند.\n\n### کاربرد و محدودیت\nبرای خانواده‌ها، این پرسش که چه کسی هماهنگی پیگیری را بر عهده دارد می‌تواند موضوع گفت‌وگو با تیم درمان باشد. یافته‌های مرور به تنهایی برای انتخاب یک برنامه درمانی فردی کافی نیستند.\n\n### منبع\nLeithaus و همکاران، ۲۰۲۲؛ PMID: 35855092. این پیش‌نویس نیازمند بررسی علمی و پزشکی است.',
  },
]

const { getPayload } = await import('payload')
const { default: config } = await import('../payload.config')
const payload = await getPayload({ config })
try {
  for (const entry of entries) {
    const existing = await payload.find({ collection: 'scientificArticles', where: { slug: { equals: entry.slug } }, draft: true, overrideAccess: true, limit: 1 })
    if (existing.docs.length) { console.log(`Preserved existing draft: ${entry.slug}`); continue }
    const sources = await payload.find({ collection: 'researchEvidence', where: { sourceUrl: { equals: `https://pubmed.ncbi.nlm.nih.gov/${entry.pmid}/` } }, overrideAccess: true, limit: 1 })
    const source = sources.docs[0] ?? await payload.create({ collection: 'researchEvidence', overrideAccess: true, data: {
      title: entry.sourceTitle, sourceType: 'peer_reviewed_study', sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${entry.pmid}/`,
      doi: entry.doi, citation: entry.citation, evidenceStatus: 'unverified',
      limitations: 'بررسی اولیه بر اساس چکیده نمایه‌شده؛ متن کامل، اصلاحیه‌ها و وضعیت بازپس‌گیری نیازمند بررسی بازبین است.',
    } })
    await payload.create({ collection: 'scientificArticles', draft: true, overrideAccess: true, data: {
      title: entry.title, slug: entry.slug, summary: entry.summary, body: entry.body, sources: [source.id], reviewStatus: 'draft', visibility: 'draft',
      reviewNotes: 'پیش‌نویس مبتنی بر چکیده؛ پیش از تأیید، منبع و متن نیازمند بازبینی علمی و پزشکی هستند.',
    } })
    console.log(`Created unapproved draft: ${entry.slug}`)
  }
} finally { await payload.db.destroy?.() }
