import { notFound } from 'next/navigation'
import { editorialPreviewUser } from '@/utils/editorial-preview'
import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const user = await editorialPreviewUser()
  if (!user) notFound()
  const payload = await getPayload({ config: await config })
  const result = await payload.find({
    collection: 'pages',
    where: { and: [{ visibility: { equals: 'preview' } }, { reviewStatus: { equals: 'approved' } }] },
    limit: 50,
    overrideAccess: false,
    user,
  })
  const articles = await payload.find({
    collection: 'scientificArticles',
    where: { and: [{ visibility: { equals: 'preview' } }, { reviewStatus: { equals: 'approved' } }] },
    limit: 50,
    overrideAccess: false,
    user,
  })
  const news = await payload.find({
    collection: 'medicalNews',
    where: { and: [{ visibility: { equals: 'preview' } }, { reviewStatus: { equals: 'approved' } }] },
    limit: 50,
    overrideAccess: false,
    user,
  })
  return (
    <main className="shell">
      <header className="header"><Link href="/" aria-label="صفحهٔ اصلی بهسان">بهسان</Link><span>نسخهٔ آزمایشی خصوصی</span></header>
      <section className="hero"><p className="eyebrow">محتوای روشن، مسیر مراقبت آگاهانه</p><h1>سلامت در کنار شما</h1><p>این محیط خصوصی برای آزمون نمایش محتوای مدیریت‌شده است. اطلاعات خدمت و ادعاهای پزشکی تا زمان تأیید معتبر منتشر نمی‌شوند.</p></section>
      <section aria-labelledby="pages-heading" className="content"><h2 id="pages-heading">صفحه‌های پیش‌نمایش</h2>{result.docs.length === 0 ? <p className="empty">هنوز صفحه‌ای برای پیش‌نمایش ثبت نشده است.</p> : <ul>{result.docs.map((page) => <li key={page.id}><Link href={`/pages/${page.slug}`}>{page.title}</Link></li>)}</ul>}</section>
      <section aria-labelledby="articles-heading" className="content"><h2 id="articles-heading">مقاله‌های علمی برای پیش‌نمایش</h2>{articles.docs.length === 0 ? <p className="empty">هنوز مقالهٔ تأییدشده‌ای برای پیش‌نمایش ثبت نشده است.</p> : <ul>{articles.docs.map((article) => <li key={article.id}><Link href={`/articles/${article.slug}`}>{article.title}</Link></li>)}</ul>}</section>
      <section aria-labelledby="news-heading" className="content"><h2 id="news-heading">خبرهای پزشکی برای پیش‌نمایش</h2>{news.docs.length === 0 ? <p className="empty">هنوز خبر تأییدشده‌ای برای پیش‌نمایش ثبت نشده است.</p> : <ul>{news.docs.map((item) => <li key={item.id}><Link href={`/news/${item.slug}`}>{item.title}</Link></li>)}</ul>}</section>
      <footer className="footer">پیش‌نمایش خصوصی · noindex · فاز دوم غیرفعال</footer>
    </main>
  )
}

