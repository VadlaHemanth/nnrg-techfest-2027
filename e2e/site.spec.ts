import { allowTestRenderer } from './glassProbe'
import { AxeBuilder } from '@axe-core/playwright'
import { autoSlide, chromium, expect, test } from './fixtures'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { revealAllEvents } from './event-deck'
import { EVENTS } from '../src/data/events'
import { PW_CHROMIUM_PATH } from '../scripts/browser-launch.mjs'

const INV_PATH = path.resolve('docs/source/live-inventory.json')

const normUrl = (u: string) => u.replace(/\/+$/, '')

test('parity: no All Events in navbar and all 31 external registration URLs match live inventory', async ({
  page,
}) => {
  const inv = JSON.parse(await fs.readFile(INV_PATH, 'utf8'))
  const expectedUrls = inv.events.map((e: { href: string }) => normUrl(e.href)).sort()

  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('/#departments', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#departments')).toBeVisible()
  await expect(page.locator('#home')).not.toContainText(/6 Departments|31 Events/i)
  const nav = page.locator('header nav')
  await expect(nav).not.toContainText(/Departments/i)
  await expect(nav.locator('[aria-current=page]')).toHaveText('Events')
  await expect(page.locator('#departments h2')).toHaveText('Events')
  await expect(page.locator('#departments [role=radiogroup]')).toHaveCount(1)
  await expect(page.locator('#departments [role=radio]')).toHaveCount(7)
  // Confirm navbar no longer contains "All Events" and navbar Register points to /#departments
  await expect(page.locator('header nav').getByRole('link', { name: /All Events/i })).toHaveCount(0)
  await expect(page.locator('header').getByRole('link', { name: /^Register$/i }).first()).toHaveAttribute(
    'href',
    '/#departments',
  )

  await revealAllEvents(page)
  const regLinks = page.locator('#departments ul li a[target="_blank"]')
  await expect(regLinks).toHaveCount(31)
  const renderedUrls = await regLinks.evaluateAll((els) =>
    els.map((el) => (el.getAttribute('href') || '').replace(/\/+$/, '')).sort(),
  )
  expect(renderedUrls).toEqual(expectedUrls)
  // Show each poster in full, including the event details at the edges.
  const fitModes = await page
    .locator('#departments ul li img')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).objectFit))
  expect(fitModes.length).toBe(31)
  expect(fitModes.every((m) => m === 'contain')).toBe(true)
  expect(errors).toEqual([])
})

test('journey 1: Liquid Glass department slider -> All Events -> direct details -> save -> register URL', async ({
  page,
}) => {
  await page.goto('/?fx=lite#departments', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#departments')).toBeVisible()

  // Switch to AI & ML on the department slider (zero dropdowns!)
  const deptSlider = page.getByRole('radiogroup', { name: /Filter events by department/i })
  await expect(deptSlider).toBeVisible()
  await deptSlider.getByRole('radio', { name: /CSE \(AI & ML\)/i }).click()
  await expect(page.locator('#departments').getByText(/Showing 6 events/i)).toBeVisible()

  // Switch back to All Events right in the same section
  await deptSlider.getByRole('radio', { name: /All Events/i }).click()
  await expect(page.locator('#departments').getByText(/Showing 6 of 31 events/i)).toBeVisible()

  // AI & ML stays in the same view. Its direct URL must show the same data.
  await deptSlider.getByRole('radio', { name: /CSE \(AI & ML\)/i }).click()
  await expect(page.locator('#departments [data-deck-card]')).toHaveCount(6)
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  const cards = page.locator('#departments article')
  await expect(cards.nth(0)).toContainText('Speak Sphere')
  await expect(cards.nth(1)).toContainText('Tech Titans')
  await cards.nth(1).getByRole('link', { name: 'Details', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Tech Titans')
  await page.keyboard.press('Escape')
  await expect(cards.nth(1).getByRole('link', { name: 'Details', exact: true })).toBeFocused()
  await page.goto('/departments/aiml?fx=lite', { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveURL(/\/departments\/aiml/)
  await expect(page.getByRole('heading', { name: 'CSE (AI & ML)' })).toBeVisible()
  await expect(page.locator('main ul[aria-label*="events"] li')).toHaveCount(6)

  await page.locator('main article').first().getByRole('button', { name: /Save Speak Sphere/i }).click()
  await expect(page.getByRole('status')).toContainText(/Saved Speak Sphere/i)

  const regLink = page.locator('main article').first().getByRole('link', { name: /^Register$/i })
  await expect(regLink).toHaveAttribute(
    'href',
    'https://nnrg-tech-fest-ai-ml-speaksphere-20.vercel.app/',
  )
})

test('journey 2: returning visitor saves from homepage explorer and registers each saved event directly', async ({
  page,
}) => {
  await page.goto('/?fx=lite#departments', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#departments')).toBeVisible()
  await page.locator('#departments').getByRole('button', { name: /Save Paper Presentation/i }).first().click()
  await expect(page.getByRole('button', { name: /Remove Paper Presentation from saved/ })).toBeVisible()
  await page.getByRole('searchbox').fill('Speak Sphere')
  await page.locator('#departments').getByRole('button', { name: /Save Speak Sphere/i }).click()
  await expect(page.getByRole('button', { name: /Remove Speak Sphere from saved/ })).toBeVisible()
  const header = page.locator('header')
  await header.getByRole('button', { name: 'Open navigation menu' }).click()
  await header.getByRole('link', { name: 'Saved (2)', exact: true }).click()
  await expect(page).toHaveURL(/view=saved#departments$/)
  const cards = page.locator('#departments [data-deck-card]')
  await expect(cards).toHaveCount(2)
  // Each saved ticket keeps its own external form; there is no queue page.
  const ids = await cards.evaluateAll(items => items.map(item => item.getAttribute('data-deck-card')))
  expect(ids.map(id => EVENTS.find(e => e.id === id)?.name).sort()).toEqual(['Paper Presentation', 'Speak Sphere'])
  for (const id of ids) {
    await expect(page.locator(`[data-deck-card="${id}"]`).getByRole('link', { name: 'Register', exact: true }))
      .toHaveAttribute('href', EVENTS.find(e => e.id === id)!.registerUrl)
  }
  await expect(page.getByRole('link', { name: /Register Saved/i })).toHaveCount(0)
  await expect(page.locator('a[href^="/register"]')).toHaveCount(0)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(cards).toHaveCount(2)
})

test('journey 3: keyboard + reduced motion searches, opens details, closes, finds coordinator & maps', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1366, height: 768 } })
  const page = autoSlide(await ctx.newPage())

  await page.goto('/?fx=lite#departments', { waitUntil: 'networkidle' })
  const search = page.locator('#departments').getByRole('searchbox')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await search.fill('Speak Sphere')
  await expect(page.locator('#departments').getByText(/Showing 1 event/i)).toBeVisible()

  const detail = page.locator('#departments').getByRole('link', { name: 'Details', exact: true }).first()
  await detail.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  await expect(detail).toBeFocused()
  // Navigate to team coordinator (Liquid Glass slider!) & directions on home
  await page.locator('#team').scrollIntoViewIfNeeded()
  await page.getByRole('radiogroup', { name: /Team groups/i }).getByRole('radio', { name: 'AI&ML' }).click()
  await expect(page.locator('a[href^="tel:"]').first()).toBeVisible()

  await page.locator('#arrive').scrollIntoViewIfNeeded()
  await expect(page.getByRole('link', { name: /Open in Google Maps/i })).toHaveAttribute(
    'href',
    /google\.com\/maps/,
  )
  await ctx.close()
})

test('hover acceptance: living gradient, clipped desktop hover and stars during zoom', async ({
  page,
  isMobile,
}) => {
  test.skip(Boolean(isMobile), 'Fine pointer hover test runs on desktop only')
  test.setTimeout(90000)
  const pageErrors: string[] = []
  page.on('pageerror', (e) => pageErrors.push(e.message))
  await page.goto('/?qa=1&fx=lite', { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)

  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const dept = document.getElementById('departments')
          // The short hero track is about 78vh before Events reaches the viewport.
          return dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) / window.innerHeight : 0
        }),
      { timeout: 15000 },
    )
    .toBeGreaterThan(0.6)

  const totalPin = await page.evaluate(() => {
    const dept = document.getElementById('departments')
    return dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) : 3600
  })

  await page.evaluate(y => scrollTo(0, y), totalPin * 0.46)
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const y = document.querySelectorAll('[data-title-line]')[1]?.getBoundingClientRect().y ?? 999
          const qa = window.__nnrgQA
          return Boolean(qa?.armed && qa?.inkReady && qa?.ambientActive && y < 420)
        }),
      { timeout: 15000 },
    )
    .toBe(true)

  // Ambient pinpoint stars spawn without any mouse hover, while hover cursor glow remains 0
  await expect
    .poll(async () => page.evaluate(() => window.__nnrgQA?.ambientStarsSpawned ?? 0), { timeout: 5000 })
    .toBeGreaterThanOrEqual(1)
  const qaIdle = await page.evaluate(() => window.__nnrgQA)
  expect(qaIdle?.glowActivations ?? 0).toBe(0)
  expect(qaIdle?.hoverActive).toBe(false)

  // Move to far sky outside proximity halo -> hover glow still zero
  const h1Box = await page.locator('h1').boundingBox()
  const span2Check = await page.locator('[data-title-line]').nth(1).boundingBox()
  expect(h1Box).not.toBeNull()
  expect(span2Check).not.toBeNull()
  expect(span2Check!.y).toBeLessThan(420)
  if (h1Box && span2Check) {
    await page.mouse.move(12, 88)
    await page.waitForTimeout(200)
    const qaSky = await page.evaluate(() => window.__nnrgQA)
    expect(qaSky?.glowActivations ?? 0).toBe(0)

    const span2 = await page.locator('[data-title-line]').nth(1).boundingBox()
    expect(span2).not.toBeNull()
    if (span2) {
      // Move onto visible ink on line 1 -> cursor hover glow activates, blur clears hoverActive
      const first = (await page.locator('[data-title-line]').first().boundingBox())!
      await page.mouse.move(first.x + first.width * 0.04, first.y + first.height * 0.52)
      await expect.poll(() => page.evaluate(() => window.__nnrgQA?.hoverActive)).toBe(true)
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      expect(await page.evaluate(() => window.__nnrgQA?.hoverActive)).toBe(false)

      const beforeSweep = await page.evaluate(() => window.__nnrgQA!.starsSpawned)
      // Real sweep across visible upper line 2 ink ("TECH FEST 2027")
      const sy = span2.y + span2.height * 0.25
      await page.mouse.move(span2.x + span2.width * 0.08, sy)
      for (let s = 1; s <= 12; s++) {
        await page.mouse.move(span2.x + span2.width * (0.08 + s * 0.07), sy)
        await page.waitForTimeout(45)
      }
      await page.waitForTimeout(60)
      const qaHit = await page.evaluate(() => window.__nnrgQA)
      expect(qaHit?.glowActivations ?? 0).toBeGreaterThanOrEqual(1)
      expect((qaHit?.starsSpawned ?? 0) - beforeSweep).toBeGreaterThanOrEqual(5)
      expect(pageErrors).toEqual([])

      // Verify destination-in strictly clips glow & stars inside bold letterforms (zero sky bleed)
      const skyAlpha = await page.evaluate(() => {
        const c = document.querySelector('h1')?.parentElement?.querySelector('canvas')
        const g = c?.getContext('2d')
        if (!c || !g) return -1
        return g.getImageData(12, 12, 1, 1).data[3]
      })
      expect(skyAlpha).toBe(0)

      await page.evaluate(y => scrollTo(0, y), totalPin * 0.72)
      const zoomed = (await page.locator('[data-title-line]').first().boundingBox())!
      await page.mouse.move(zoomed.x + zoomed.width * 0.04, zoomed.y + zoomed.height * 0.65)
      await expect.poll(() => page.evaluate(() => window.__nnrgQA?.hoverActive)).toBe(true)
      expect(await page.evaluate(() => window.__nnrgQA?.rafActive)).toBe(true)
    }
  }
})

test('storage persistence across browser restart + two-tab sync', async ({ browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Persistent profile restart check runs in Chromium')
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nnrg-persist-'))
  try {
    const ctx1 = await chromium.launchPersistentContext(userDataDir, {
      executablePath: PW_CHROMIUM_PATH,
      args: ['--no-sandbox', '--disable-3d-apis'],
    })
    const p1 = autoSlide(await ctx1.newPage())
    const p2 = autoSlide(await ctx1.newPage())
    await p1.goto(`${baseURL}/events`, { waitUntil: 'networkidle' })
    await p2.goto(`${baseURL}/saved`, { waitUntil: 'networkidle' })

    await p1.getByRole('button', { name: 'Show more', exact: true }).click()
    await p1.getByRole('button', { name: /Save Speak Sphere/i }).click()
    await expect(p2.getByText('Speak Sphere')).toBeVisible()
    await ctx1.close()

    // Reopen same browser profile
    const ctx2 = await chromium.launchPersistentContext(userDataDir, {
      executablePath: PW_CHROMIUM_PATH,
      args: ['--no-sandbox', '--disable-3d-apis'],
    })
    const p3 = autoSlide(await ctx2.newPage())
    await p3.goto(`${baseURL}/saved`, { waitUntil: 'networkidle' })
    await expect(p3.getByText('Speak Sphere')).toBeVisible()
    await ctx2.close()
  } finally {
    await fs.rm(userDataDir, { recursive: true, force: true })
  }
})

test('WebGL2 disabled fallback + failed media graceful degradation + deep links & hash redirect', async ({
  browserName, baseURL,
}) => {
  test.skip(browserName !== 'chromium', 'Chromium flag check')
  const b = await chromium.launch({
    executablePath: PW_CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-3d-apis'],
  })
  const ctx = await b.newContext({ baseURL, viewport: { width: 1440, height: 900 } })
  const page = autoSlide(await ctx.newPage())
  await page.route('https://res.cloudinary.com/**', (route) => route.abort())
  await page.route('**/media/posters/**', (route) => route.abort())
  await page.goto('/#events', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#departments')).toBeVisible()
  await page.getByRole('searchbox').fill('Speak Sphere')
  await expect(page.locator('#departments').getByRole('link', { name: 'Speak Sphere', exact: true })).toBeVisible()
  await expect(page.locator('.event-poster [role=img]')).toHaveText('Speak Sphere')
  await page.goto('/events/aiml-speak-sphere', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Speak Sphere' })).toBeVisible()
  await b.close()
})

test('axe accessibility audit across key routes (0 critical/serious violations)', async ({ page }) => {
  test.setTimeout(150000)
  const routes = ['/?fx=lite', '/events?fx=lite', '/departments/aiml?fx=lite', '/events/aiml-speak-sphere?fx=lite', '/saved?fx=lite', '/no-such-page?fx=lite']
  for (const r of routes) {
    await page.goto(r, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible()
    await page.waitForTimeout(300)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .exclude('.hero-world canvas')
      .analyze()
    const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
    expect(severe, `axe violations on ${r}: ${JSON.stringify(severe.map((v) => ({ id: v.id, nodes: v.nodes.length, help: v.help })))}`).toEqual([])
  }
})

test('no horizontal overflow across desktop & mobile viewports + 0 WebGL context leak on modal open/close', async ({
  page,
  browserName,
  isMobile,
}) => {
  test.setTimeout(240000)
  await page.addInitScript(() => {
    let created = 0
    const orig = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl2' || type === 'webgl') created++
      ;(window as unknown as { __glCount: number }).__glCount = created
      return orig.apply(this, [type, ...args] as Parameters<typeof orig>)
    }
  })

  await page.goto('/', { waitUntil: 'networkidle' })
  const overflowHome = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  )
  expect(overflowHome).toBe(false)

  if (browserName === 'chromium') await allowTestRenderer(page)
  await page.goto('/events?fx=full&qa=1', { waitUntil: 'domcontentloaded' })
  if (browserName === 'chromium') {
    // Count from the initialized kit so shader compilation isn't mistaken for a leak.
    await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
    await expect(page.locator('header [data-glass-ready]').first()).toBeVisible({ timeout: 45000 })
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  )
  expect(overflow).toBe(false)

  if (browserName === 'chromium') {
    const startCount = await page.evaluate(() => (window as unknown as { __glCount?: number }).__glCount ?? 0)
    const details = page.getByRole('link', { name: 'Details', exact: true }).first()
    for (let i = 0; i < 5; i++) {
      await (isMobile ? details.tap() : details.click())
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 60000 })
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden({ timeout: 20000 })
    }
    const endCount = await page.evaluate(() => (window as unknown as { __glCount?: number }).__glCount ?? 0)
    expect(endCount - startCount).toBeLessThanOrEqual(2)
  }
})
