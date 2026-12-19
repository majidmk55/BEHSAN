import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const output = path.resolve(process.cwd(), '..', 'evidence', 'v65', 'reference-comparison')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.BEHSAN_CHROME_PATH, headless: true })
const results: unknown[] = []
try {
  for (const width of [1440, 390]) {
    for (const [name, url] of [['reference', 'https://www.mysourceofhealth.com/'], ['behsan', 'http://127.0.0.1:3111/']] as const) {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      try {
        const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
        await page.waitForTimeout(1500)
        const dismissed: string[] = []
        const controls = name === 'reference' ? await page.locator('button, [role="button"], input[type="button"]').evaluateAll((els) => els.map((el) => ({
          text: (el.textContent || '').trim().slice(0, 80),
          aria: el.getAttribute('aria-label'),
          title: el.getAttribute('title'),
          className: el.getAttribute('class')?.slice(0, 100),
        })).slice(0, 60)) : []
        if (name === 'reference') {
          for (const [label, locator] of [
            ['cookie-reject', page.locator('.cookie-reject-all').first()],
            ['close-dialog', page.getByRole('button', { name: /^(close|dismiss)$/i }).first()],
          ] as const) {
            if (await locator.isVisible()) {
              await locator.click({ timeout: 3000 }).then(() => dismissed.push(label)).catch(() => undefined)
            }
          }
        }
        const metrics = await page.evaluate(`(() => {
          const box = (el) => {
            if (!el) return null
            const r = el.getBoundingClientRect()
            const s = getComputedStyle(el)
            return { x: r.x, y: r.y, width: r.width, height: r.height, fontSize: s.fontSize, fontFamily: s.fontFamily, background: s.backgroundColor }
          }
          return {
            title: document.title, scrollWidth: document.documentElement.scrollWidth,
            header: box(document.querySelector('header')), navigation: box(document.querySelector('header nav')),
            heroHeading: box(document.querySelector('h1')), main: box(document.querySelector('main')),
            headingCount: document.querySelectorAll('h1').length, images: document.images.length,
          }
        })()`)
        await page.screenshot({ path: path.join(output, `${name}-${width}.png`), timeout: 15000 })
        results.push({ name, width, status: response?.status(), dismissed, controls, metrics })
      } catch (error) {
        results.push({ name, width, error: String(error) })
      } finally { await page.close() }
    }
  }
} finally {
  await browser.close()
  await writeFile(path.join(output, 'comparison.json'), JSON.stringify({ results, limitation: 'Geometry and screenshots only. Visual fidelity requires human review.' }, null, 2))
}
