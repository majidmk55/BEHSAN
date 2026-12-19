import React from 'react'
import './styles.css'

export const metadata = {
  description: 'نسخهٔ آزمایشی خصوصی بهسان برای بررسی یکپارچگی CMS.',
  title: 'بهسان | پیش‌نمایش خصوصی',
  robots: { index: false, follow: false },
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{props.children}</body>
    </html>
  )
}
