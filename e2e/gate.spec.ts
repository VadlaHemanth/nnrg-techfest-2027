import { allowTestRenderer } from './glassProbe'
import { expect, slideToOpen, test } from './fixtures'

test.use({ autoOpen: false })

const locked = (page: import('./fixtures').Page) =>
  page.evaluate(() => document.documentElement.hasAttribute('data-campus-loading'))

test('the curtain waits for the visitor: Loading, then a working slider, then Opening until ready', async ({ page }) => {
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
  // "Loading" came first, while the slider got ready.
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
  await page.goBack()
  await page.goForward()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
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
  await expect(page.getByRole('status').filter({ hasText: 'Loading' })).toBeVisible()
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

test('the real Liquid Glass slider opens the site by pointer or finger', async ({ page, isMobile, browserName }) => {
  test.skip(browserName !== 'chromium', 'The software renderer probe runs in Chromium')
  await allowTestRenderer(page)
  // Hold readiness (the first campus photo) so Opening can be seen on the slider.
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route(/\/media\/campus-[dm]-\d+\.(avif|webp|jpe?g)/, async route => {
    await held
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('status').filter({ hasText: 'Loading' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-glass-mode', 'webgl', { timeout: 40000 })
  const kit = page.locator('#campus-gate-slot [data-glass-host].campus-slide')
  await expect(kit).toBeVisible({ timeout: 40000 })
  await expect(kit.locator('canvas')).toHaveCount(1)
  // Offered only once its lens has drawn, and with no fill behind the thumb.
  await expect(kit).toHaveAttribute('data-glass-moving', '')
  await expect(kit.locator('[data-glass-slide=fill]')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(page.locator('.campus-slide-keep[data-sweep-keep]')).toHaveCount(1)
  await slideToOpen(page, { via: isMobile ? 'touch' : 'pointer' })
  // The slider stays and says Opening; the alternative leaves.
  await expect(kit).toBeVisible()
  await expect(kit.locator('[data-glass-slide=status]')).toHaveText('Opening')
  await expect(page.locator('.campus-wait')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Open without sliding' })).toBeHidden()
  expect(await locked(page)).toBe(true)
  release()
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
  await expect(page.locator('#campus-loader')).toBeHidden()
})

test('the curtain links have no hover or press box and keep a focus ring', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Forces pseudo states through the Chromium DevTools protocol')
  for (const theme of ['light', 'dark']) {
    await page.goto(`/?theme=${theme}`)
    const skip = page.getByRole('button', { name: 'Open without sliding' })
    await expect(skip).toBeVisible({ timeout: 40000 })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument')
    expect(await page.locator('.campus-skip').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
    for (const selector of ['.campus-skip', '.campus-hint', '.campus-open']) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
      if (!nodeId) continue
      const look = () => page.locator(selector).evaluate(el => {
        const style = getComputedStyle(el)
        return [style.backgroundImage, style.backgroundColor]
      })
      // Hover and press add no box: they look exactly like the control at rest
      // (the text links have no fill at all, the fallback button keeps its pill).
      const rest = await look()
      expect(rest[0], `${theme} ${selector} rest`).toBe('none')
      for (const state of ['hover', 'active']) {
        await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [state] })
        expect(await look(), `${theme} ${selector} ${state}`).toEqual(rest)
      }
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
    }
    await cdp.detach()
    await skip.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    expect(await page.locator('.campus-skip:focus-visible').evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none')
  }
})

test('after the slide, Opening holds the place of the control until the page is ready', async ({ page }) => {
  // Readiness decodes the first campus photo: hold it, not a timer.
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route(/\/media\/campus-[dm]-\d+\.(avif|webp|jpe?g)/, async route => {
    await held
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const control = page.locator('#campus-gate-slot :is(.campus-slide, .campus-plain-slide)')
  await expect(control).toBeVisible({ timeout: 40000 })
  const place = (await control.boundingBox())!
  await slideToOpen(page)
  const wait = page.locator('.campus-wait')
  await expect(wait).toBeVisible()
  await expect(wait).toHaveText('Opening')
  await expect(page.getByRole('button', { name: 'Open without sliding' })).toBeHidden()
  const box = (await wait.boundingBox())!
  expect(Math.abs(box.y - place.y)).toBeLessThan(1)
  expect(Math.abs(box.height - place.height)).toBeLessThan(1)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  expect(await locked(page)).toBe(true)
  await expect(page.locator('#root')).toHaveAttribute('inert', '')
  release()
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
})

test('a ready page never opens by itself past the 15 second deadline', async ({ page }) => {
  test.setTimeout(80000)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-campus-gate', 'slide', { timeout: 40000 })
  await expect(page.locator('html')).toHaveAttribute('data-campus-prepared', '', { timeout: 40000 })
  await page.waitForTimeout(16000)
  expect(await locked(page)).toBe(true)
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-timed-out', '')
  await expect(page.getByRole('button', { name: 'Open the site' })).toBeHidden()
})

for (const [name, viewport] of [['320', { width: 320, height: 568 }], ['landscape', { width: 740, height: 340 }]] as const) {
  test(`the gate fits a ${name} screen`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    const control = page.locator('#campus-gate-slot :is(.campus-slide, .campus-plain-slide)')
    await expect(control).toBeInViewport({ ratio: 1, timeout: 40000 })
    await expect(page.getByRole('button', { name: 'Open without sliding' })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    await slideToOpen(page)
    await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 40000 })
  })
}
