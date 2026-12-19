import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const origin = new URL(process.env.BEHSAN_LOCAL_ORIGIN || 'http://127.0.0.1:3104')
if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(origin.hostname) || !origin.port || origin.pathname !== '/') {
  throw new Error('Browser qualification requires an explicit loopback HTTP origin.')
}
const evidenceDir = path.resolve(process.cwd(), '..', 'evidence', 'v65', 'browser-matrix')
await mkdir(evidenceDir, { recursive: true })
const results: Record<string, unknown>[] = []
const browser = await chromium.launch({ executablePath: process.env.BEHSAN_CHROME_PATH, headless: true })
try {
  for (const viewport of [1920, 1440, 1280, 1024, 768, 430, 390, 375, 320].map((width) => ({ width, height: width <= 430 ? 812 : 900 }))) {
    const page = await browser.newPage({ viewport, locale: 'fa-IR' })
    const errors: string[] = []
    const failed: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('requestfailed', (request) => failed.push(`${request.method()} ${new URL(request.url()).pathname}`))
    const response = await page.goto(origin.toString(), { waitUntil: 'networkidle' })
    const state = await page.evaluate(() => ({
      language: document.documentElement.lang,
      direction: document.documentElement.dir,
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      headings: document.querySelectorAll('main h1').length,
      main: !!document.querySelector('main'),
      navigation: !!document.querySelector('header nav[aria-label]'),
      brokenImages: [...document.images].filter((image) => image.complete && image.naturalWidth === 0).length,
    }))
    const toggle = page.locator('header .toggle')
    let mobileToggle: boolean | null = null
    if (await toggle.isVisible()) {
      await toggle.click()
      const opened = await toggle.getAttribute('aria-expanded') === 'true'
      await page.keyboard.press('Escape')
      mobileToggle = opened && await toggle.getAttribute('aria-expanded') === 'false'
      await toggle.click()
    }
    const summary = page.locator('header details summary').first()
    let dropdown = false
    if (await summary.isVisible()) {
      await summary.click()
      dropdown = await summary.locator('..').evaluate((element) => (element as HTMLDetailsElement).open)
      await page.keyboard.press('Escape')
      dropdown = dropdown && !await summary.locator('..').evaluate((element) => (element as HTMLDetailsElement).open)
    }
    if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'true') await toggle.click()
    await page.screenshot({ path: path.join(evidenceDir, `home-${viewport.width}.png`), fullPage: true })
    const passed = response?.status() === 200 && state.language === 'fa' && state.direction === 'rtl' && state.width <= state.viewport && state.headings === 1 && state.main && state.navigation && state.brokenImages === 0 && !errors.length && !failed.length && mobileToggle !== false && dropdown
    results.push({ viewport, status: response?.status(), state, mobileToggle, dropdown, errors, failed, passed })
    await page.close()
  }
} finally {
  await browser.close()
  await writeFile(path.join(evidenceDir, 'qualification.json'), JSON.stringify({ origin: origin.origin, results, passed: results.length === 9 && results.every((result) => result.passed) }, null, 2))
}
if (results.some((result) => !result.passed)) process.exitCode = 1
