import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../payload.config'

const database = new URL(process.env.DATABASE_URL || '')
if (database.hostname !== '127.0.0.1' || database.port !== '5443' || database.pathname !== '/behsan_v66') {
  throw new Error('Only the isolated V6.6 database is permitted.')
}

const sourceUrl = 'https://www.pcori.org/news-release/2026/pcori-awards-funding-new-patient-centered-research-inform-healthcare-decisions'
const slug = 'pcori-patient-centered-research-2026'
const payload = await getPayload({ config: await config })
try {
  const existing = await payload.find({ collection: 'medicalNews', where: { slug: { equals: slug } }, draft: true, limit: 1, overrideAccess: true })
  if (existing.docs.length) throw new Error('Draft already exists; no records were changed.')
  const sources = await payload.find({ collection: 'researchEvidence', where: { sourceUrl: { equals: sourceUrl } }, limit: 1, overrideAccess: true })
  const source = sources.docs[0] ?? await payload.create({ collection: 'researchEvidence', overrideAccess: true, data: {
    title: 'PCORI awards funding for new patient-centered research to inform healthcare decisions',
    sourceType: 'other', sourceUrl, publisher: 'Patient-Centered Outcomes Research Institute',
    publicationDate: '2026-12-15', citation: 'PCORI. News release, 15 December 2026.',
    evidenceStatus: 'unverified', correctionStatus: 'unknown', retractionStatus: 'unknown',
    limitations: 'اطلاعیه تأمین مالی است و نتایج مطالعات را گزارش نمی‌کند. نیازمند بررسی سردبیری است.',
  } })
  const article = await payload.create({ collection: 'medicalNews', draft: true, overrideAccess: true, data: {
    title: 'اعلام حمایت مالی از ۳۳ پروژه پژوهش سلامت بیمارمحور در آمریکا', slug,
    summary: 'مؤسسه پژوهش نتایج بیمارمحور آمریکا از تصویب حمایت مالی برای مجموعه‌ای از پروژه‌های پژوهشی خبر داد.',
    body: '### محورهای اعلام‌شده\nبر اساس اطلاعیه ۱۵ دسامبر ۲۰۲۶ مؤسسه PCORI، پروژه‌های جدید موضوعاتی مانند غربالگری و مراقبت سرطان، درد مزمن و مراقبت از افراد مبتلا به زوال عقل را در بر می‌گیرند. بخشی از پروژه‌ها از داده‌های موجود خدمات سلامت استفاده خواهند کرد.\n\n### وضعیت شواهد\nاین خبر درباره تأمین مالی پژوهش‌هاست و نتیجه قطعی درباره اثربخشی درمان‌ها ارائه نمی‌کند. طبق اطلاعیه، نهایی‌شدن قراردادهای مؤسسه همچنان در پیش است.',
    newsType: 'public_health', publishedAt: '2026-12-15', sources: [source.id],
    claims: [{ claimId: 'funding-01', evidenceId: 'pcori-release-01', statement: 'PCORI حمایت مالی از ۳۳ پروژه جدید را تصویب کرده است.', source: source.id, stance: 'supports', uncertainty: 'نهایی‌شدن قراردادها در انتظار است.' }],
    reviewStatus: 'draft', visibility: 'draft',
  } })
  console.log(JSON.stringify({ created: true, newsId: article.id, sourceId: source.id, status: 'draft', sourceStatus: source.evidenceStatus }))
} finally { await payload.destroy() }
