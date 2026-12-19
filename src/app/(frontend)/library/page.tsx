import { librarySearchWhere } from '@/utils/persian-search'
import { notFound } from 'next/navigation'
import { editorialPreviewUser } from '@/utils/editorial-preview'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload } from 'payload'
import type { Where } from 'payload'
import config from '@/payload.config'
import { isDisplayableEvidence } from '@/utils/evidence-policy'
import { isCatalogDisplayable, libraryContentHref, libraryQueryHref, parseLibraryQuery } from '@/utils/library-catalog'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'کتابخانه مقالات و اخبار | پیش‌نمایش خصوصی بهسان',
  description: 'جستجوی مطالب علمی و اخبار پزشکی دارای تأیید بازبینی در محیط خصوصی بهسان.',
  robots: { index: false, follow: false },
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

export default async function ContentLibrary({ searchParams }: { searchParams: SearchParams }) {
  const user = await editorialPreviewUser()
  if (!user) notFound()
  const query = parseLibraryQuery(await searchParams)
  const collection = query.kind === 'news' ? 'medicalNews' : 'scientificArticles'
  const conditions: Where[] = [
    { visibility: { equals: 'preview' } },
    { reviewStatus: { equals: 'approved' } },
  ]
  const search = librarySearchWhere(query.q)
  const where: Where = {
    and: [
      ...conditions,
      ...(search ? [search] : []),
    ],
  }
  let cards: Array<{ slug: string; title: string; summary: string }> = []
  let hasNextPage = false
  let available = true
  try {
    const payload = await getPayload({ config: await config })
    // Keep staff content ACLs intact. Research evidence has a stricter read
    // ACL, so its relationships may be returned as IDs (not populated objects).
    // Resolve only the IDs referenced by eligible documents, on the server,
    // matching the existing article/news detail-route evidence policy.
    const result = await payload.find({ collection, where, limit: 12, page: query.page, depth: 0, sort: '-updatedAt', overrideAccess: false, user })
    const eligible = result.docs.filter((doc) => doc.visibility === 'preview' && doc.reviewStatus === 'approved')
    const idsFor = (doc: (typeof eligible)[number]) => (doc.sources ?? []).map((source) => typeof source === 'object' && source !== null ? source.id : source)
    const evidenceIDs = [...new Set(eligible.flatMap(idsFor))]
    const verifiedSources = new Map<number, unknown>()
    if (evidenceIDs.length) {
      const sources = await payload.find({
        collection: 'researchEvidence', where: { id: { in: evidenceIDs } },
        depth: 0, limit: evidenceIDs.length, overrideAccess: true,
      })
      for (const source of sources.docs) if (isDisplayableEvidence(source)) verifiedSources.set(source.id, source)
    }
    cards = eligible.filter((doc) => isCatalogDisplayable({
      ...doc, sources: idsFor(doc).map((id) => verifiedSources.get(id)),
    }, isDisplayableEvidence)).map((doc) => ({
      slug: doc.slug,
      title: doc.title,
      summary: doc.summary,
    }))
    hasNextPage = result.hasNextPage
  } catch (error) {
    console.error('Library preview could not read approved CMS content.', error)
    available = false
  }

  return (
    <main className="shell behsan-library" id="main">
      <a className="library-skip" href="#library-results">رفتن به نتایج</a>
      <header className="header"><Link href="/">بهسان</Link><span>پیش‌نمایش خصوصی · بدون انتشار عمومی</span></header>
      <section className="library-hero" aria-labelledby="library-title">
        <p className="eyebrow">آکادمی سلامت بهسان</p>
        <h1 id="library-title">کتابخانه علمی و اخبار سلامت</h1>
        <p>مطالب پس از بررسی علمی و راستی‌آزمایی منابع در این محیط خصوصی نمایش داده می‌شوند. پیش‌نویس‌ها و منابع نامعتبر در نتایج جایی ندارند.</p>
        <form method="get" action="/library" role="search" className="library-search-form">
          <label htmlFor="library-query">جستجو در عنوان و خلاصه</label>
          <div className="library-form-row">
            <input id="library-query" type="search" name="q" maxLength={80} defaultValue={query.q} placeholder="مثلاً ایمنی بیمار یا مراقبت سالمند" />
            <label htmlFor="library-kind">نوع محتوا</label>
            <select id="library-kind" name="kind" defaultValue={query.kind}>
              <option value="article">مقالات علمی</option>
              <option value="news">اخبار پزشکی و دارویی</option>
            </select>
            <button type="submit">جستجو</button>
          </div>
        </form>
      </section>
      <section id="library-results" className="library-results" aria-live="polite" aria-labelledby="library-results-title">
        <div className="library-results-head">
          <h2 id="library-results-title">{query.kind === 'news' ? 'اخبار بررسی‌شده' : 'مقالات بررسی‌شده'}</h2>
          {query.q ? <span>عبارت جستجو: «{query.q}»</span> : <span>فقط موارد واجد شرایط نمایش</span>}
        </div>
        {!available ? (
          <div role="status" className="library-empty">در حال حاضر اتصال به کتابخانه در دسترس نیست. اطلاعات تأییدنشده نمایش داده نمی‌شود.</div>
        ) : cards.length ? (
          <div className="library-grid">{cards.map((item) => {
            const href = libraryContentHref(query.kind, item.slug)
            if (!href) return null
            return <article className="library-card" key={`${query.kind}:${item.slug}`}>
              <p className="library-card-kicker">{query.kind === 'news' ? 'خبر پزشکی · پیش‌نمایش' : 'مقاله علمی · پیش‌نمایش'}</p>
              <h3><Link href={href}>{item.title}</Link></h3>
              <p>{item.summary}</p>
              <Link className="library-card-link" href={href}>مشاهده مطلب و منابع</Link>
            </article>
          })}</div>
        ) : <div role="status" className="library-empty">در این صفحه مطلب واجد شرایطی یافت نشد. ممکن است محتوا هنوز در انتظار بررسی علمی باشد.</div>}
        {available && (query.page > 1 || hasNextPage) ? <nav className="library-pagination" aria-label="صفحه‌بندی کتابخانه">
          {query.page > 1 && <Link href={libraryQueryHref({ ...query, page: query.page - 1 })}>صفحه قبل</Link>}
          <span>صفحه {query.page.toLocaleString('fa-IR')}</span>
          {hasNextPage && query.page < 100 && <Link href={libraryQueryHref({ ...query, page: query.page + 1 })}>صفحه بعد</Link>}
        </nav> : null}
      </section>
      <section className="library-disclosure" aria-labelledby="library-disclosure-title">
        <h2 id="library-disclosure-title">درباره اعتبار مطالب</h2>
        <p>محتوا جنبه آموزشی دارد و جایگزین معاینه یا تصمیم درمانی شخصی نیست. وضعیت تأیید یک مطلب فقط مربوط به نسخه بررسی‌شده آن است؛ تغییرات بعدی نیاز به بازبینی مجدد دارند.</p>
      </section>
      <footer className="footer">نسخه خصوصی — محتوای منتشرنشده، اطلاعات بیماران و داده‌های شخصی نمایش داده نمی‌شود.</footer>
    </main>
  )
}
