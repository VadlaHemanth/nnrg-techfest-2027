import { AxeBuilder } from '@axe-core/playwright'
import { chromium, expect, test } from '@playwright/test'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { PW_CHROMIUM_PATH } from '../scripts/browser-launch.mjs'

const INV_PATH = path.resolve('docs/source/live-inventory.json')

test('parity: all 31 external registration URLs match live inventory exactly', async ({ page }) => {
  const inv = JSON.parse(await fs.readFile(INV_PATH, 'utf8'))
  const expectedUrls = inv.events.map((e: { href: string }) => e.href).sort()

  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('/events', { waitUntil: 'networkidle' })
  const renderedUrls = await page.locator('ul li a', { hasText: 'Register' }).evaluateAll((els) =>
    els.map((el) => el.getAttribute('href') || '').sort(),
  )
  expect(renderedUrls).toHaveLength(31)
  expect(renderedUrls).toEqual(expectedUrls)
  expect(errors).toEqual([])
})

test('journey 1: campus -> department deck -> save event -> register URL', async ({ page }) => {
  await page.goto('/#departments', { waitUntil: 'networkidle' })
  await expect(page.locator('#departments')).toBeVisible()

  await page.getByRole('link', { name: /CSE \(AI & ML\)/i }).click()
  await expect(page).toHaveURL(/\/departments\/aiml/)
  await expect(page.getByRole('heading', { name: 'CSE (AI & ML)' })).toBeVisible()

  await page.getByRole('button', { name: /Save Speak Sphere/i }).click()
  await expect(page.getByRole('status')).toContainText(/Saved Speak Sphere/i)

  const regLink = page.getByRole('link', { name: /^Register$/i }).first()
  await expect(regLink).toHaveAttribute(
    'href',
    'https://nnrg-tech-fest-ai-ml-speaksphere-20.vercel.app/',
  )
})

test('journey 2: returning visitor opens Saved and resumes guided queue', async ({ page }) => {
  await page.goto('/events', { waitUntil: 'networkidle' })
  // Save 2 events from different departments
  await page.getByRole('button', { name: /Save Paper Presentation/i }).first().click()
  await page.getByRole('button', { name: /Save Speak Sphere/i }).click()

  await page.goto('/saved', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: 'Saved Events' })).toBeVisible()
  await expect(page.getByText('Speak Sphere')).toBeVisible()

  await page.getByRole('button', { name: /Register Saved/i }).click()
  await expect(page).toHaveURL(/\/register\?mode=saved/)
  await expect(page.getByText(/Queue item 1 of 2/i)).toBeVisible()

  await page.getByRole('button', { name: /I've finished this form/i }).click()
  await expect(page.getByText(/Queue item 2 of 2/i)).toBeVisible()

  // Reload preserves queue progress
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByText(/1 \/ 2 marked finished/i)).toBeVisible()
})

test('journey 3: keyboard + reduced motion searches, opens details, closes, finds coordinator & maps', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1366, height: 768 } })
  const page = await ctx.newPage()

  await page.goto('/events?fx=lite', { waitUntil: 'networkidle' })
  const search = page.getByRole('searchbox')
  await search.fill('Speak Sphere')
  await expect(page.getByText(/Showing 1 event/i)).toBeVisible()

  await page.getByRole('link', { name: 'Details' }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  // Navigate to team coordinator & directions on home
  await page.goto('/#team', { waitUntil: 'networkidle' })
  await page.getByRole('tab', { name: 'AI&ML' }).click()
  await expect(page.locator('a[href^="tel:"]').first()).toBeVisible()

  await page.locator('#arrive').scrollIntoViewIfNeeded()
  await expect(page.getByRole('link', { name: /Open in Google Maps/i })).toHaveAttribute(
    'href',
    /google\.com\/maps/,
  )
  await ctx.close()
})

test('hover acceptance: zero accidental glints on idle/scroll/sky; activates on real ink move; clears on scroll/blur', async ({
  page,
  isMobile,
}) => {
  test.skip(Boolean(isMobile), 'Fine pointer hover test runs on desktop only')
  await page.goto('/?qa=1', { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)

  const totalPin = await page.evaluate(() => {
    const dept = document.getElementById('departments')
    return dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) : 4500
  })

  // Hold mouse steady at center while scrolling -> must never activate
  await page.mouse.move(720, 260)
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(totalPin * 0.42))
  await page.waitForTimeout(750)
  const qaIdle = await page.evaluate(() => window.__nnrgQA)
  expect(qaIdle?.glowActivations ?? 0).toBe(0)
  expect(qaIdle?.rafActive).toBe(false)

  // Move to sky above title -> still zero
  const h1Box = await page.locator('h1').boundingBox()
  expect(h1Box).not.toBeNull()
  if (h1Box) {
    await page.mouse.move(h1Box.x + h1Box.width * 0.5, Math.max(8, h1Box.y - 30))
    await page.waitForTimeout(160)
    const qaSky = await page.evaluate(() => window.__nnrgQA)
    expect(qaSky?.glowActivations ?? 0).toBe(0)

    // Real sweep across visible line 2 ink -> MUST activate
    const ty = h1Box.y + h1Box.height * 0.62
    await page.mouse.move(h1Box.x + h1Box.width * 0.14, ty)
    for (let s = 1; s <= 7; s++) {
      await page.mouse.move(h1Box.x + h1Box.width * (0.14 + s * 0.08), ty, { steps: 3 })
      await page.waitForTimeout(25)
    }
    const qaHit = await page.evaluate(() => window.__nnrgQA)
    expect(qaHit?.glowActivations ?? 0).toBeGreaterThanOrEqual(1)

    // Scrolling immediately clears active glow
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(totalPin * 0.5))
    await page.waitForTimeout(120)
    const qaAfterScroll = await page.evaluate(() => window.__nnrgQA)
    expect(qaAfterScroll?.rafActive).toBe(false)
  }
})

test('storage persistence across browser restart + two-tab sync', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'Persistent profile restart check runs in Chromium')
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nnrg-persist-'))
  try {
    const ctx1 = await chromium.launchPersistentContext(userDataDir, {
      executablePath: PW_CHROMIUM_PATH,
      args: ['--no-sandbox', '--disable-3d-apis'],
    })
    const p1 = await ctx1.newPage()
    const p2 = await ctx1.newPage()
    await p1.goto('http://127.0.0.1:4173/events', { waitUntil: 'networkidle' })
    await p2.goto('http://127.0.0.1:4173/saved', { waitUntil: 'networkidle' })

    await p1.getByRole('button', { name: /Save Speak Sphere/i }).click()
    await expect(p2.getByText('Speak Sphere')).toBeVisible()
    await ctx1.close()

    // Reopen same browser profile
    const ctx2 = await chromium.launchPersistentContext(userDataDir, {
      executablePath: PW_CHROMIUM_PATH,
      args: ['--no-sandbox', '--disable-3d-apis'],
    })
    const p3 = await ctx2.newPage()
    await p3.goto('http://127.0.0.1:4173/saved', { waitUntil: 'networkidle' })
    await expect(p3.getByText('Speak Sphere')).toBeVisible()
    await ctx2.close()
  } finally {
    await fs.rm(userDataDir, { recursive: true, force: true })
  }
})

test('WebGL2 disabled fallback + failed media graceful degradation + deep links & hash redirect', async ({
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Chromium flag check')
  const b = await chromium.launch({
    executablePath: PW_CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-3d-apis'],
  })
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.route('https://res.cloudinary.com/**', (route) => route.abort())
  await page.goto('/#events', { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/events/)
  await expect(page.getByRole('heading', { name: 'All Events' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Speak Sphere' })).toBeVisible()
  await page.goto('/events/aiml-speak-sphere', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: 'Speak Sphere' })).toBeVisible()
  await b.close()
})

test('axe accessibility audit across key routes (0 critical/serious violations)', async ({ page }) => {
  const routes = ['/', '/events', '/departments/aiml', '/events/aiml-speak-sphere', '/saved', '/register']
  for (const r of routes) {
    await page.goto(r, { waitUntil: 'networkidle' })
    if (r === '/') {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    }
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .exclude('.hero-world canvas')
      .analyze()
    const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
    expect(severe, `axe violations on ${r}: ${JSON.stringify(severe.map((v) => ({ id: v.id, nodes: v.nodes.length })))}`).toEqual([])
  }
})

test('no horizontal overflow across desktop & mobile viewports + 0 WebGL context leak on modal open/close', async ({
  page,
  browserName,
}) => {
  await page.addInitScript(() => {
    let created = 0
    const orig = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl2' || type === 'webgl') created++
      ;(window as unknown as { __glCount: number }).__glCount = created
      return orig.apply(this, [type, ...args] as Parameters<typeof orig>)
    }
  })

  await page.goto('/events', { waitUntil: 'networkidle' })
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  )
  expect(overflow).toBe(false)

  if (browserName === 'chromium') {
    const startCount = await page.evaluate(() => (window as unknown as { __glCount?: number }).__glCount ?? 0)
    for (let i = 0; i < 5; i++) {
      await page.getByRole('link', { name: 'Details' }).first().click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    }
    const endCount = await page.evaluate(() => (window as unknown as { __glCount?: number }).__glCount ?? 0)
    expect(endCount - startCount).toBeLessThanOrEqual(2)
  }
})
