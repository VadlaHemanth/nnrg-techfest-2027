import { expect, slideToOpen, test, type Page } from './fixtures'
import sharp from 'sharp'

const ready = async (page: Page) => {
  await slideToOpen(page)
  await page.waitForSelector('html[data-motion]:not([data-campus-loading])')
  // Measure the resting header and hero: let the curtain and their entrances finish.
  await page.locator('#campus-loader').waitFor({ state: 'hidden' })
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter(a => a.effect instanceof KeyframeEffect && (a.effect.target as Element | null)?.closest?.('header, .campus-actions') &&
      a.effect.getComputedTiming().endTime !== Infinity)
    .map(a => a.finished.catch(() => {}))))
}
const sizes = [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024], [1024, 768],
  [1440, 900], [2560, 900], [3440, 1080], [3440, 1440]]

test('shell title keeps NNRG above TECH FEST, with the year on line two or three', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This case sizes the viewport explicitly')
  await page.goto('/?fx=lite')
  await ready(page)
  await page.evaluate(() => document.fonts.ready)
  for (const phase of [0.55, 0.92, 0]) {
    if (phase === 0) await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('html')).toHaveAttribute('data-motion', phase === 0 ? 'off' : 'on')
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      const state = await page.evaluate(async phase => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        scrollTo(0, (box('#home').height - box('.campus-stage').height) * phase)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const [first, second, year] = [...document.querySelectorAll('[data-title-line]')]
          .map(el => el.getBoundingClientRect())
        const world = box('.hero-world')
        const sign = world.top + world.height * (matchMedia('(max-aspect-ratio:4/5)').matches ? 1690/3840 : 330/941)
        const cta = box('.campus-actions a')
        return {
          fontSize: parseFloat(getComputedStyle(document.querySelector('.hero-type-position')!).fontSize),
          separated: second.top >= first.bottom - 1 && year.top >= second.top - 1,
          fits: first.top > box('header').bottom && year.bottom < sign &&
            (innerWidth / innerHeight <= 2.5 || cta.top > world.top + world.height * 645/941) &&
            [first, second, year].every(line => line.left >= 0 && line.right <= innerWidth),
          centered: Math.abs(cta.left + cta.width/2 - innerWidth/2) < 1,
          overflow: document.documentElement.scrollWidth - innerWidth,
        }
      }, phase)
      expect(state, `${width}×${height} at ${phase}`).toMatchObject({ separated: true, fits: true, centered: true, overflow: 0 })
      if (width === 2560) expect(state.fontSize).toBeGreaterThan(phase === 0 ? 120 : 80)
    }
  }
})

test.describe('touch viewport', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 680 } })

  test('the first campus photo keeps its size through hydration', async ({ page }) => {
    let release!: () => void
    const held = new Promise<void>(resolve => { release = resolve })
    await page.route(/\/assets\/index-.*\.js$/, async route => {
      await held
      await route.continue()
    })
    await page.goto('/?fx=lite', { waitUntil: 'commit' })
    const photo = page.locator('.hero-world')
    const before = await photo.boundingBox()
    release()
    await ready(page)
    const after = await photo.boundingBox()
    expect(before).not.toBeNull()
    expect(after).not.toBeNull()
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(after![key] - before![key])).toBeLessThan(1)
    }
  })

  test('toolbar resize keeps the photo and scrim still and rotation recomposes the scene', async ({ page, browserName }) => {
    if (browserName === 'chromium') {
      const session = await page.context().newCDPSession(page)
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 46, bottom: 18 } })
    }
    await page.goto('/?fx=lite')
    await ready(page)
    await page.touchscreen.tap(20, 160)
    await page.evaluate(() => scrollTo(0, 350))
    const measure = () => page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const photo = box('.hero-world')
      const ground = box('.hero-bottom-scrim')
      const action = box('.campus-actions a')
      return {
        header: box('header').top, logo: box('.site-logo').top,
        sign: photo.top + photo.height * 1690 / 3840, photoHeight: photo.height,
        shade: ground.top, covered: ground.bottom >= innerHeight && photo.bottom >= innerHeight,
        button: action.top, centered: Math.abs(action.left + action.width / 2 - innerWidth / 2) < 1,
        clear: action.bottom < innerHeight && ground.top < action.top,
      }
    })
    const initial = await measure()
    expect(initial).toMatchObject({ header: 0, covered: true, centered: true, clear: true })
    if (browserName === 'chromium') expect(initial.logo).toBeGreaterThanOrEqual(46)
    for (const height of [700, 760, 680]) {
      await page.setViewportSize({ width: 390, height })
      expect(await measure()).toEqual(initial)
    }
    await page.setViewportSize({ width: 740, height: 390 })
    await expect.poll(measure).toMatchObject({ header: 0, centered: true, clear: true, covered: true })
    expect((await measure()).photoHeight).toBeLessThan(initial.photoHeight)
  })
})

test('round full-logo icons have transparent corners and a red wordmark', async ({ isMobile }) => {
  test.skip(isMobile, 'Shared static assets')
  for (const size of [16, 32, 64, 180, 192]) {
    const file = size === 180 ? 'apple-touch-icon' : 'favicon'
    const { data, info } = await sharp(`dist/media/${file}-nnrg-${size}.png`).raw().toBuffer({ resolveWithObject: true })
    expect([info.width, info.height, info.channels]).toEqual([size, size, 4])
    for (const corner of [0, size-1, size*(size-1), size*size-1]) expect(data[corner*4+3]).toBe(0)
    const redColumns = new Set<number>()
    for (let y = Math.floor(size/2); y < size*0.78; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y*size+x)*4
        if (data[i]-data[i+1] > 60) redColumns.add(x)
      }
    }
    expect(redColumns.size).toBeGreaterThan(size * 0.6)
  }
})

test.describe('welcome gate without a slide', () => {
  test.use({ autoOpen: false })

  test('direct welcome never opens by itself, even after the former five-second play', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('html')).toHaveAttribute('data-campus-gate', 'slide', { timeout: 40000 })
    await page.waitForTimeout(6000)
    await expect(page.locator('html')).toHaveAttribute('data-campus-loading', '')
    await expect(page.locator('#root')).toHaveAttribute('inert', '')
    await ready(page)
    await expect(page.locator('#root')).not.toHaveAttribute('inert', '')
    await page.goto('/')
    await expect(page.locator('html')).not.toHaveAttribute('data-campus-intro')
    await ready(page)
  })
})

test.describe('welcome gate', () => {
  test.use({ autoOpen: false })

  test('fresh welcome permits play and the slide, then says Please wait until assets are in', async ({ page, isMobile }) => {
    let release!: () => void
    const hold = new Promise<void>(resolve => { release = resolve })
    await page.route(/\/media\/campus-[dm]-\d+\.(avif|webp)/, async route => {
      await hold
      await route.continue()
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const shoot = page.getByRole('button', { name: 'Send a shooting star' })
    await (isMobile ? shoot.tap() : shoot.press('Enter'))
    await (isMobile ? page.touchscreen.tap(42, 62) : page.mouse.click(42, 62))
    await slideToOpen(page, { via: isMobile ? 'button' : 'pointer' })
    await page.waitForTimeout(600)
    await expect(page.locator('#root')).toHaveAttribute('inert', '')
    await expect(page.getByRole('status').filter({ hasText: 'Please wait' })).toBeVisible()
    release()
    await ready(page)
    await expect(page.locator('#root')).not.toHaveAttribute('inert', '')
    await page.reload()
    await expect(page.locator('html')).not.toHaveAttribute('data-campus-intro')
    await ready(page)
  })
})

// A decoded image and opaque title can both be hidden under a stale fade veil.
// Sample the rendered campus itself, excluding the header and action group.
async function expectCampusPhoto(page: Page) {
  const { width, height } = page.viewportSize()!
  const bitmap = await page.screenshot({
    scale: 'css',
    clip: { x: 0, y: Math.round(height * 0.3), width, height: Math.round(height * 0.4) },
  })
  const { channels } = await sharp(bitmap).stats()
  expect(channels[1].stdev).toBeGreaterThan(20)
}

test('a direct Events link skips the welcome play and lands on Events after the slide', async ({ page }) => {
  await page.goto('/#departments', { waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(page.locator('#events-heading')).toBeInViewport()
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-intro')
  expect(await page.evaluate(() => localStorage.getItem('nnrg.welcome.v1'))).toBeNull()
})

test('Motion and Glass persist separately, static title stays alive until OS reduces motion', async ({ page, isMobile }) => {
  await page.goto('/?qa=1&fx=lite')
  await ready(page)
  const html = page.locator('html')
  const motion = page.locator('header [aria-label^="Motion"]:visible')
  const glass = page.locator('header [aria-label^="Liquid Glass"]:visible')
  const menu = page.getByRole('button', { name: 'Open navigation menu' })
  if (isMobile) await menu.tap()
  await expect(motion).toHaveAccessibleName('Motion On')
  if (isMobile) await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Reveal title' }).click()
  await expect(page.locator('.hero-reveal')).toBeHidden()
  if (isMobile) await menu.tap()
  await (isMobile ? motion.tap() : motion.press('Space'))
  await expect(html).toHaveAttribute('data-motion', 'off')
  await expect(glass).toHaveAccessibleName(/Liquid Glass On/)
  await expect(page.locator('.hero-reveal')).toBeHidden()
  await expect(page.locator('.nnrg-title-move')).toHaveCSS('opacity', '1')
  await expect(page.locator('.hero-fade-veil')).toHaveCSS('opacity', '0')
  await expect(page.locator('.hero-world')).toHaveCSS('visibility', 'visible')
  await expectCampusPhoto(page)
  await expect.poll(() => page.evaluate(() => window.__nnrgQA?.ambientStarsSpawned ?? 0)).toBeGreaterThan(0)
  const line = (await page.locator('[data-title-line]').first().boundingBox())!
  const x = line.x + line.width * 0.04
  const y = line.y + line.height * 0.5
  await (isMobile ? page.touchscreen.tap(x, y) : page.mouse.move(x, y))
  await expect.poll(() => page.evaluate(() => window.__nnrgQA?.glowActivations ?? 0)).toBeGreaterThan(0)
  await glass.click()
  await page.reload()
  await ready(page)
  if (isMobile) await menu.tap()
  await expect(motion).toHaveAccessibleName('Motion Off')
  if (isMobile) await page.keyboard.press('Escape')
  await expect(page.locator('#campus-loader')).toBeHidden()
  await expectCampusPhoto(page)
  await expect(glass).toHaveAccessibleName('Liquid Glass Off')
  await page.getByRole('link', { name: 'Explore Events' }).click()
  await expect(page.locator('#events-heading')).toBeInViewport()
  const offset = () => page.locator('#departments').evaluate(el => el.getBoundingClientRect().top)
  const before = await offset()
  if (isMobile) await menu.tap()
  await motion.click()
  await expect(html).toHaveAttribute('data-motion', 'on')
  await expect.poll(offset).toBeCloseTo(before, 0)
  await expect(html).toHaveAttribute('data-glass', 'off')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  if (isMobile) await menu.tap()
  await expect(motion).toBeDisabled()
  if (isMobile) await page.keyboard.press('Escape')
  await expect.poll(() => page.evaluate(() => window.__nnrgQA?.rafActive ?? false)).toBe(false)
  await page.evaluate(() => scrollTo(0, 0))
  await expect(page.locator('.hero-fade-veil')).toHaveCSS('opacity', '0')
  await expectCampusPhoto(page)
})

test('Saved count is in the menu, with keyboard dismissal and saved-only navigation', async ({ page, isMobile }) => {
  await page.goto('/events?fx=lite')
  await ready(page)
  await page.getByRole('button', { name: 'Save Paper Presentation', exact: true }).first().click()
  const header = page.locator('header')
  const menu = header.getByRole('button', { name: 'Open navigation menu' })
  const saved = header.getByRole('link', { name: 'Saved (1)', exact: true })
  await expect(saved).toHaveCount(0)
  await menu.press('Enter')
  await expect(saved).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await (isMobile ? menu.tap() : menu.click())
  await (isMobile ? saved.tap() : saved.click())
  await expect(page).toHaveURL(/view=saved#departments$/)
  await expect(page.getByRole('heading', { name: 'Saved Events' })).toBeVisible()
})
