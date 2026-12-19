import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import manifest from '../src/legacy/slot-manifest.json'

const origin = new URL(process.env.BEHSAN_LOCAL_ORIGIN || 'http://127.0.0.1:3108')
if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(origin.hostname) || !origin.port) throw new Error('Loopback origin required.')
const browser = await chromium.launch({ executablePath: process.env.BEHSAN_CHROME_PATH, headless: true })
const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
const results: { route: string; status: number; issues: string[] }[] = []
try {
  for (const route of manifest.routes) {
    const response = await page.goto(new URL(route.routePath, origin).toString(), { waitUntil: 'domcontentloaded' })
    const issues = await page.evaluate(() => {
      const failures: string[] = []
      if (document.documentElement.lang !== 'fa' || document.documentElement.dir !== 'rtl') failures.push('language-or-direction')
      if (document.querySelectorAll('main').length !== 1) failures.push('main-landmark')
      if (document.querySelectorAll('main h1').length !== 1) failures.push('h1-count')
      if ([...document.images].some((image) => !image.hasAttribute('alt'))) failures.push('image-alt')
      if ([...document.querySelectorAll('button')].some((button) => !button.textContent?.trim() && !button.getAttribute('aria-label') && !button.getAttribute('aria-labelledby'))) failures.push('button-name')
      if (document.documentElement.scrollWidth > window.innerWidth) failures.push('horizontal-overflow')
      return failures
    })
    results.push({ route: route.routePath, status: response?.status() ?? 0, issues })
  }
} finally {
  await browser.close()
  await writeFile(path.resolve(process.cwd(), '..', 'evidence', 'v65', 'accessibility-structural.json'), JSON.stringify({
    method: 'Chromium at 375px: structural checks only; does not establish WCAG conformance or screen reader usability.',
    results, passed: results.length === manifest.routes.length && results.every((r) => r.status === 200 && !r.issues.length),
  }, null, 2))
}
if (results.some((r) => r.status !== 200 || r.issues.length)) process.exitCode = 1
