import { answerSummary } from '@/utils/answer-policy'

/** Only mount after the existing content and evidence approval gate. */
export function AnswerSummary({ summary }: { summary: unknown }) {
  const text = answerSummary(summary)
  if (!text) return null
  return <section aria-labelledby="editorial-summary"><h2 id="editorial-summary">خلاصه مطلب</h2><p>{text}</p><p><a href="#verified-sources">مشاهده منابع و محدودیت‌های علمی</a></p></section>
}
