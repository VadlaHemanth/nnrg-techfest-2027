import { expect, test } from './fixtures'
import type { Locator } from '@playwright/test'
import { allowTestRenderer } from './glassProbe'

async function expectNoWash(control: Locator) {
  const surface = () => control.evaluate(el => {
    const style = getComputedStyle(el)
    return [style.backgroundColor, style.backgroundImage, style.boxShadow]
  })
  const before = await surface()
  await control.hover()
  await expect.poll(surface).toEqual(before)
}

test('header settings fit and never add a hover fill in either theme', async ({ page, isMobile, browserName }) => {
  test.skip(isMobile || browserName !== 'chromium', 'Resize a fine pointer across both header layouts')
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 32, bottom: 14 } })
  await page.goto('/events?fx=lite')
  const header = page.locator('header')
  const theme = header.getByRole('button', { name: /^Switch to .* glass theme/ })
  const motion = header.getByRole('switch', { name: /^Motion/ })
  const open = header.getByRole('button', { name: 'Open navigation menu' })
  for (const mode of ['dark', 'light']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
    await expect(page.locator('#campus-loader')).toBeHidden()
    for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 568], [568, 320]]) {
      await page.setViewportSize({ width, height })
      const compact = width < 1024
      const glass = header.getByRole(compact ? 'button' : 'switch', { name: /^Liquid Glass/ })
      await expect(glass).toHaveCount(1)
      await expect(motion).toHaveCount(compact ? 0 : 1)
      await expect(theme).toHaveCount(1)
      await expect(open).toHaveCount(1)
      const row = header.locator('a:visible, button:visible')
      await expect(row).toHaveCount(compact ? 5 : 10)
      const fits = await row.evaluateAll(items => {
        const boxes = items.map(el => el.getBoundingClientRect())
        return boxes.every((r, i) => r.top >= 32 && r.left >= 0 && r.right <= innerWidth &&
          (!i || r.left >= boxes[i - 1].right))
      })
      expect(fits, `${width}px ${mode}`).toBe(true)
      if (compact) await expect(theme).toHaveCSS('width', '44px')
      await page.mouse.move(1, 1)
      await expectNoWash(theme)
      await expectNoWash(glass)
      if (compact) await open.press('Enter')
      await expect(motion).toHaveAttribute('aria-checked', 'true')
      await expectNoWash(motion)
      if (compact) {
        await motion.focus()
        await expect(motion).toBeInViewport({ ratio: 1 })
        await page.keyboard.press('Escape')
        await expect(open).toBeFocused()
      }
    }
    if (mode === 'dark') {
      await theme.click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
      await expect(page.locator('html')).not.toHaveAttribute('data-theme-sweep')
    }
  }
})

test('compact Glass menu has one keyboard Motion setting, with focus restored across renderers', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || isMobile, 'Exercise the shared WebGL engine at compact width')
  await page.setViewportSize({ width: 390, height: 844 })
  await allowTestRenderer(page)
  await page.goto('/events?fx=full', { waitUntil: 'domcontentloaded' })
  const root = page.locator('html')
  await expect(page.locator('#campus-loader')).toBeHidden({ timeout: 35000 })
  await expect(root).toHaveAttribute('data-glass-mode', 'webgl')
  const menu = page.getByRole('button', { name: 'Open navigation menu' })
  await menu.press('Enter')
  const motion = page.getByRole('menuitemcheckbox', { name: 'Motion On' })
  await expect(motion).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('End')
  await expect(motion).toBeFocused()
  await expect(motion).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await page.keyboard.press('Space')
  await expect(root).toHaveAttribute('data-motion', 'off')
  await expect(menu).toBeFocused()
  await menu.press('Enter')
  await page.getByRole('switch', { name: 'Motion Off' }).press('Space')
  await expect(root).toHaveAttribute('data-motion', 'on')
  await expect(root).toHaveAttribute('data-glass-mode', 'webgl')
  await expect(menu).toBeFocused()
})

// Header, logo and menu links glide to their section instead of jumping.
const offsetOf = (page: import('@playwright/test').Page, id: string) =>
  page.evaluate((target) => {
    const el = document.getElementById(target)
    if (!el) return Infinity
    return Math.round(el.getBoundingClientRect().top - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0))
  }, id)

// Records scrollY on every frame while `action` runs, then returns the samples. Counting frames
// (not milliseconds) keeps the check independent of how busy the host is.
async function trace(page: import('@playwright/test').Page, action: () => Promise<unknown>, settleMs = 2600) {
  await page.evaluate(() => {
    const w = window as unknown as { __y: number[] }
    w.__y = []
    const rec = () => {
      w.__y.push(Math.round(scrollY))
      if (w.__y.length < 1200) requestAnimationFrame(rec)
    }
    requestAnimationFrame(rec)
  })
  await action()
  await page.waitForTimeout(settleMs)
  return page.evaluate(() => (window as unknown as { __y: number[] }).__y)
}

function expectGlide(ys: number[]) {
  const start = ys[0]
  const end = ys[ys.length - 1]
  expect(Math.abs(end - start)).toBeGreaterThan(200)
  const lo = Math.min(start, end) + 8
  const hi = Math.max(start, end) - 8
  const between = ys.filter((y) => y > lo && y < hi)
  // Several different in-between positions: a jump would have none.
  expect(new Set(between).size).toBeGreaterThan(1)
}

test('section links glide, re-clicks glide again, and a gesture stops the glide', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop navigation row')
  await page.goto('/?fx=lite')
  await expect(page.locator('#campus-loader')).toBeHidden()
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  await page.waitForTimeout(800)

  // Home -> About.
  expectGlide(await trace(page, () => nav.getByRole('link', { name: 'About' }).click()))
  await expect.poll(() => offsetOf(page, 'about'), { timeout: 8000 }).toBeLessThanOrEqual(2)
  await expect(page).toHaveURL(/#about$/)

  // Clicking the current section again still glides (the URL does not change).
  await page.evaluate(() => scrollBy({ top: -700, behavior: 'instant' }))
  expectGlide(await trace(page, () => nav.getByRole('link', { name: 'About' }).click()))
  await expect.poll(() => offsetOf(page, 'about'), { timeout: 8000 }).toBeLessThanOrEqual(2)

  // The logo returns to the top with a glide.
  expectGlide(await trace(page, () => page.getByRole('link', { name: 'NNRG Tech Fest 2027 home' }).click()))
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 8000 }).toBe(0)

  // A wheel turn ends the glide where it is.
  await page.evaluate(() => {
    const w = window as unknown as { __n: number }
    w.__n = 0
    addEventListener('scroll', () => { w.__n++ }, { passive: true })
  })
  await nav.getByRole('link', { name: 'Team' }).click()
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 8000 }).toBeGreaterThan(300)
  await page.mouse.wheel(0, 5)
  await page.waitForTimeout(150)
  const held = await page.evaluate(() => scrollY)
  await page.waitForTimeout(900)
  expect(Math.abs((await page.evaluate(() => scrollY)) - held)).toBeLessThan(60)
  expect(await offsetOf(page, 'team')).toBeGreaterThan(40)
})

test('a link from another route lands on its section, and reduced motion jumps', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop navigation row')
  await page.goto('/events?fx=lite')
  await expect(page.locator('#campus-loader')).toBeHidden()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Team' }).click()
  await expect(page).toHaveURL(/\/#team$/)
  await expect.poll(() => offsetOf(page, 'team'), { timeout: 10000 }).toBeLessThanOrEqual(2)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const ys = await trace(
    page,
    () => page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'About' }).click(),
    900,
  )
  await expect.poll(() => offsetOf(page, 'about'), { timeout: 1500 }).toBeLessThanOrEqual(2)
  // No in-between frames: one step to the target.
  expect(new Set(ys).size).toBeLessThanOrEqual(3)
})

test('menu links glide on phones', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Compact header')
  await page.goto('/?fx=lite')
  await expect(page.locator('#campus-loader')).toBeHidden()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Open navigation menu' }).click()
  const ys = await trace(page, () =>
    page.getByRole('navigation', { name: 'Navigation menu' }).getByRole('link', { name: 'Questions' }).click(),
  )
  expectGlide(ys)
  await expect.poll(() => offsetOf(page, 'faq'), { timeout: 10000 }).toBeLessThanOrEqual(2)
})

// Theme, Liquid Glass and menu share one resting box, whichever renderer draws them.
async function expectOneCircle(page: import('@playwright/test').Page, label: string) {
  const boxes = await page.evaluate(() =>
    ['header .theme-toggle', 'header .glass-toggle', 'header [aria-label*="navigation menu"]'].map((selector) => {
      const r = document.querySelector(selector)!.getBoundingClientRect()
      return [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]
    }),
  )
  expect(boxes[1], `${label}: Liquid Glass vs Theme`).toEqual(boxes[0])
  expect(boxes[2], `${label}: Menu vs Theme`).toEqual(boxes[0])
}

test('the mobile Theme, Liquid Glass and Menu buttons are the same size with glass On and Off', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Compact header')
  await page.goto('/?fx=lite')
  await expect(page.locator('#campus-loader')).toBeHidden()
  await expectOneCircle(page, 'glass On (CSS)')
  await page.locator('header .glass-toggle').click()
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'off')
  await expectOneCircle(page, 'glass Off')
  await page.evaluate(() => scrollTo(0, 2600))
  await page.waitForTimeout(500)
  await expectOneCircle(page, 'glass Off, scrolled')
})

test('the mobile Liquid Glass toggle is real glass and switches On, Off, On cleanly in both themes', async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'Compact header on the real WebGL engine')
  test.skip(!process.env.NNRG_REAL_GL, 'Opt in with NNRG_REAL_GL=1 under a Mesa WebGL profile and a long start-up allowance')
  test.setTimeout(240000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await allowTestRenderer(page)
  await page.goto('/?fx=full')
  const html = page.locator('html')
  const header = page.locator('header')
  const toggle = header.getByRole('button', { name: /^Liquid Glass/ })
  for (const theme of ['dark', 'light']) {
    if ((await html.getAttribute('data-theme')) !== theme) {
      await page.evaluate((next) => localStorage.setItem('nnrg.theme.v1', next), theme)
      await page.reload()
    }
    await expect(html).toHaveAttribute('data-theme', theme)
    await expect(html).toHaveAttribute('data-glass-mode', 'webgl', { timeout: 120000 })
    await expect(html).not.toHaveAttribute('data-campus-loading', '', { timeout: 120000 })
    // It is drawn by the engine like the theme and menu buttons, not by the flat fallback.
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(toggle.locator('xpath=ancestor-or-self::*[@data-glass-host][1]')).toHaveCount(1, { timeout: 60000 })
    await expect(toggle).not.toHaveClass(/lite-btn/)
    await expect(toggle.locator('span')).toHaveText('On')
    await expectOneCircle(page, `${theme} WebGL`)
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `/tmp/nnrg21-nav/toggle-${theme}-sky-on.png`, clip: { x: 0, y: 0, width: 390, height: 90 } })
    for (const round of [1, 2]) {
      await toggle.click()
      await expect(html).toHaveAttribute('data-glass', 'off')
      await expect(toggle).toHaveAttribute('aria-pressed', 'false')
      await expect(toggle.locator('span')).toHaveText('Off')
      await expect(header.locator('[data-glass-host]')).toHaveCount(0, { timeout: 30000 })
      if (round === 1) await page.screenshot({ path: `/tmp/nnrg21-nav/toggle-${theme}-sky-off.png`, clip: { x: 0, y: 0, width: 390, height: 90 } })
      await toggle.click()
      await expect(html).toHaveAttribute('data-glass', 'on')
      await expect(html).toHaveAttribute('data-glass-mode', 'webgl', { timeout: 120000 })
      await expect(toggle).toHaveAttribute('aria-pressed', 'true')
      await expect(header.locator('[data-glass-host]:not([data-glass-ready])')).toHaveCount(0, { timeout: 90000 })
    }
    // Over page content once the hero has scrolled away.
    await page.evaluate(() => scrollTo(0, 2600))
    await page.waitForTimeout(800)
    await page.screenshot({ path: `/tmp/nnrg21-nav/toggle-${theme}-scrolled-on.png`, clip: { x: 0, y: 0, width: 390, height: 90 } })
    await page.evaluate(() => scrollTo(0, 0))
  }
  expect(errors).toEqual([])
})
