import { expect, slideToOpen, test } from './fixtures'

test.use({ autoOpen: false })

const locked = (page: import('./fixtures').Page) =>
  page.evaluate(() => document.documentElement.hasAttribute('data-campus-loading'))

test('the curtain waits for the visitor: Please wait, then a working slider, then Please wait until ready', async ({ page }) => {
  const states: string[] = []
  await page.exposeFunction('gateState', (state: string) => { if (states.at(-1) !== state) states.push(state) })
  await page.addInitScript(() => {
    const report = () => {
      const root = document.documentElement
      void (window as Window & { gateState?: (s: string) => void }).gateState?.(root.dataset.campusGate ?? 'open')
    }
    new MutationObserver(report).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-campus-gate', 'data-campus-loading'] })
  })
  await page.goto('/')
  const slider = page.locator('#campus-gate-slot').getByRole('slider', { name: 'Slide to open' })
  await expect(slider).toBeVisible({ timeout: 40000 })
  await expect(page.locator('html')).toHaveAttribute('data-campus-gate', 'slide')
  // "Please wait" came first, while the slider got ready.
  expect(states.slice(0, 2)).toEqual(['wait', 'slide'])
  // A long wait never opens the site behind the visitor, nor does a key elsewhere.
  await page.waitForTimeout(2500)
  await page.keyboard.press('Escape')
  expect(await locked(page)).toBe(true)
  await expect(page.locator('#root')).toHaveAttribute('inert', '')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden')
  await slideToOpen(page)
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
  await expect(page.locator('#root')).not.toHaveAttribute('inert', '')
  expect(states.slice(states.indexOf('slide'))).toEqual(['slide', 'opening', 'open'])
  // Entrances still run after the curtain.
  await expect.poll(() => page.locator('header .site-logo').evaluate(el => el.getAnimations().length)).toBeGreaterThan(0)
  await expect(page.locator('#campus-gate-slot')).toBeEmpty()
})

test('a short drag or a tap on the track springs back and keeps the curtain', async ({ page }) => {
  await page.goto('/')
  const host = page.locator('#campus-gate-slot :is(.campus-slide, .campus-plain-slide)')
  await expect(host).toBeVisible({ timeout: 40000 })
  const box = (await host.boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.height / 2, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.45, y, { steps: 6 })
  await page.mouse.up()
  await page.mouse.click(box.x + box.width - 12, y)
  await page.waitForTimeout(800)
  expect(await locked(page)).toBe(true)
  await expect(page.locator('html')).toHaveAttribute('data-campus-gate', 'slide')
})

test('keyboard and a single tap open the site without a drag', async ({ page }) => {
  await page.goto('/events/')
  await slideToOpen(page, { via: 'keys' })
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
  await page.goto('/')
  await slideToOpen(page, { via: 'button' })
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
})

test('a deep link lands on its section after the slide, and SPA navigation never asks again', async ({ page }) => {
  await page.goto('/#team')
  await slideToOpen(page)
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
  await expect(page.locator('#team-heading')).toBeInViewport()
  expect(new URL(page.url()).hash).toBe('#team')
  await page.locator('header').getByRole('link', { name: 'Register', exact: true }).click()
  await expect(page.locator('#events-heading')).toBeInViewport()
  await page.locator('[data-deck-card] a[href^="/events/"]').first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await locked(page)).toBe(false)
  await expect(page.locator('#campus-loader')).toBeHidden()
})

test('reduced motion and Glass Off still offer a working slider', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => localStorage.setItem('nnrg.glass.v1', 'off'))
  await page.goto('/')
  await expect(page.locator('#campus-gate-slot .campus-plain-slide')).toBeVisible({ timeout: 40000 })
  await slideToOpen(page)
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
})

test('a failed app bundle leaves a plain Open button instead of a trap', async ({ page }) => {
  test.setTimeout(60000)
  await page.route(/\/assets\/index-[^/]+\.js$/, route => route.abort())
  await page.goto('/')
  await expect(page.getByRole('status').filter({ hasText: 'Please wait' })).toBeVisible()
  const open = page.getByRole('button', { name: 'Open the site' })
  await expect(open).toBeVisible({ timeout: 20000 })
  await open.click()
  expect(await locked(page)).toBe(false)
  await expect(page.locator('main h1')).toBeVisible()
})

test('without JavaScript the content is there and no curtain blocks it', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.locator('main h1')).toBeVisible()
  expect(await locked(page)).toBe(false)
  await expect(page.locator('#campus-loader')).toBeHidden()
  await context.close()
})

test('a finger slides the gate open on touch screens', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || !isMobile, 'Touch input runs on the Chromium phone projects')
  await page.goto('/')
  await slideToOpen(page, { via: 'touch' })
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
})
