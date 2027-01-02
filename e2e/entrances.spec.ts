import { expect, test, type Locator, type Page } from './fixtures'

// Seek the real entrance to a reproducible intermediate frame before its first
// paint. Sampling after a fixed sleep misses the whole glide on busy runners.
async function holdEntrances(page: Page, path = '/?fx=lite') {
  await page.addInitScript(() => {
    const observer = new MutationObserver(records => {
      for (const { target } of records) {
        if (!(target instanceof HTMLElement) || target.hasAttribute('data-enter')) continue
        for (const animation of target.getAnimations()) {
          if (!(animation.effect instanceof KeyframeEffect) || animation.id) continue
          const [from] = animation.effect.getKeyframes()
          if (Number(from.opacity) !== 0 || !from.transform) continue
          const { delay = 0, duration } = animation.effect.getTiming()
          animation.id = 'entrance-' + getComputedStyle(document.getElementById('campus-loader')!).visibility
          animation.pause()
          animation.currentTime = delay + Number(duration) * 0.2
        }
      }
    })
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['data-enter'] })
  })
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on', { timeout: 40000 })
  await expect(page.locator('#campus-loader')).toBeHidden({ timeout: 40000 })
}

async function intermediate(target: Locator, direction = 1) {
  await expect.poll(() => target.evaluate(el =>
    el.getAnimations().map(a => a.id),
  )).toContain('entrance-hidden')
  const frame = await target.evaluate(el => {
    const style = getComputedStyle(el)
    const animation = el.getAnimations().find(a => a.id === 'entrance-hidden')!
    return {
      opacity: Number(style.opacity),
      y: new DOMMatrixReadOnly(style.transform).m42,
      delay: animation.effect!.getTiming().delay ?? 0,
    }
  })
  expect(frame.opacity).toBeGreaterThan(0)
  expect(frame.opacity).toBeLessThan(1)
  expect(frame.y * direction).toBeGreaterThan(2)
  return frame.delay
}

async function finish(page: Page) {
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (animation.id.startsWith('entrance-')) animation.finish()
    }
  })
}

test('the curtain clears before the header descends and hero actions rise', async ({ page }) => {
  await holdEntrances(page)
  const logo = await intermediate(page.locator('header .site-logo'), -1)
  const controls = await intermediate(page.locator('header .safe-top > div:visible'), -1)
  expect(controls).toBeGreaterThan(logo)
  const actions = await intermediate(page.locator('.campus-actions'))
  expect(actions).toBeGreaterThan(controls)
  // Mid-rise, both stacked controls keep their gap, and their current and
  // resting centres still hit the control itself, never the neighbour.
  const hits = await page.locator('.campus-actions').evaluate(group => {
    const shift = new DOMMatrixReadOnly(getComputedStyle(group).transform).m42
    const explore = group.querySelector('a')!, reveal = group.querySelector('.hero-reveal')!
    const a = explore.getBoundingClientRect(), b = reveal.getBoundingClientRect()
    const hit = (el: Element, r: DOMRect, dy: number) =>
      el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2 - dy))
    return { shift, gap: Math.round(b.top - a.bottom),
      ok: [hit(explore, a, 0), hit(explore, a, shift), hit(reveal, b, 0), hit(reveal, b, shift)] }
  })
  expect(hits.shift).toBeGreaterThan(2)
  expect(hits.gap).toBe(await page.locator('.campus-actions').evaluate(el => Math.round(parseFloat(getComputedStyle(el).rowGap))))
  expect(hits.ok).toEqual([true, true, true, true])
  await finish(page)
  await expect(page.locator('.campus-actions a')).toHaveCSS('opacity', '1')
  await expect(page.locator('#events-heading')).toHaveCSS('opacity', '0')
})

test('a first anchor jump staggers heading, count and whole tickets, then keeps them visible', async ({ page }) => {
  await holdEntrances(page)
  const heading = page.locator('#events-heading')
  const card = page.locator('[data-deck-card]').first()
  await expect(card).toHaveCSS('opacity', '0')
  // An anchor jump brings heading, count and tickets into view together. (The Register link now
  // glides there, so its blocks arrive one by one; the jump is placed directly.)
  await page.locator('#departments').evaluate(el => el.scrollIntoView({ behavior: 'instant' }))
  const title = await intermediate(heading)
  const count = await intermediate(page.locator('.event-results > p'))
  expect(count).toBeGreaterThan(title)
  expect(await intermediate(card)).toBeGreaterThan(count)
  await expect(card.locator('.event-poster img')).toHaveJSProperty('naturalWidth', 800)
  await expect(card.locator('h4')).toHaveCSS('transform', 'none')
  await card.locator('h4 a').focus()
  await expect(card).toHaveCSS('opacity', '1')
  await expect(card).toHaveCSS('transform', 'none')
  await finish(page)
  await page.locator('#team').evaluate(el => el.scrollIntoView({ behavior: 'instant' }))
  await intermediate(page.locator('#team-heading'))
  await intermediate(page.locator('.team-stage'))
  await page.locator('#departments').evaluate(el => el.scrollIntoView({ behavior: 'instant' }))
  await expect(heading).toBeInViewport()
  await expect(heading).toHaveCSS('opacity', '1')
  await expect(card).toHaveCSS('opacity', '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(page.locator('[data-enter]')).toHaveCount(0)
  await expect(page.locator('.team-stage')).toHaveCSS('transform', 'none')
  await page.getByRole('searchbox').fill('Speak Sphere')
  await expect(card).toContainText('Speak Sphere')
  await expect(card).toHaveCSS('opacity', '1')
})

test('routed details reveal the poster and heading independently', async ({ page }) => {
  await holdEntrances(page, '/events/cse-paper-presentation?fx=lite')
  await intermediate(page.locator('main .aspect-video'))
  await intermediate(page.locator('main h1'))
  await finish(page)
  await expect(page.locator('main h1')).toHaveCSS('transform', 'none')
})

test('a late start over a fading curtain leaves the seen header and hero at rest', async ({ page }) => {
  // Hold the app bundle until the startup deadline has begun the fade, as a
  // slow engine does, then let it mount.
  let resume!: () => void
  const held = new Promise<void>(resolve => { resume = resolve })
  await page.route(/\/assets\/index-[^/]+\.js$/, async route => {
    await held
    await route.continue()
  })
  await page.addInitScript(() => {
    const w = window as Window & { lowest?: number }
    const sample = () => {
      const loader = document.getElementById('campus-loader')
      const logo = document.querySelector('header .site-logo')
      if (loader && logo && Number(getComputedStyle(loader).opacity) < 0.6) {
        w.lowest = Math.min(w.lowest ?? 1, Number(getComputedStyle(logo).opacity))
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.goto('/?fx=lite', { waitUntil: 'commit' })
  await page.locator('#campus-loader').waitFor({ state: 'attached' })
  await page.evaluate(() => window.dispatchEvent(new Event('campus:ready')))
  await page.waitForFunction(() => Number(getComputedStyle(document.getElementById('campus-loader')!).opacity) < 0.6)
  resume()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on', { timeout: 40000 })
  await expect(page.locator('#campus-loader')).toBeHidden({ timeout: 40000 })
  await page.evaluate(() => new Promise(requestAnimationFrame))
  expect(await page.evaluate(() => (window as Window & { lowest?: number }).lowest)).toBe(1)
  await expect(page.locator('header .site-logo')).not.toHaveAttribute('data-enter', /./)
  await expect(page.locator('.campus-actions a')).toHaveCSS('opacity', '1')
})

test('a press in the stagger delay shows the card in place until the click or a window blur', async ({ page }) => {
  await page.goto('/?fx=lite')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on', { timeout: 40000 })
  await expect(page.locator('#campus-loader')).toBeHidden({ timeout: 40000 })
  await page.locator('[data-deck-card]').first().evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
  // Park two staggered tickets at the start of their delay.
  const parked = page.locator('[data-deck-card]').nth(1)
  const other = page.locator('[data-deck-card]').nth(2)
  for (const card of [parked, other]) {
    await expect.poll(() => card.evaluate(el => el.getAnimations().length)).toBeGreaterThan(0)
    await card.evaluate(el => el.getAnimations().forEach(a => { a.pause(); a.currentTime = 0 }))
  }
  const save = parked.locator('button[aria-pressed]')
  const box = (await save.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(parked).toHaveAttribute('data-enter-held', '')
  await expect(parked).toHaveCSS('opacity', '1')
  expect(await parked.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)).toBeGreaterThan(2)
  await page.mouse.up()
  await expect(save).toHaveAttribute('aria-pressed', 'true')
  await expect(parked).not.toHaveAttribute('data-enter-held', /.*/)
  await expect(parked).toHaveCSS('transform', 'none')
  // A press whose release never arrives here finishes on blur.
  const box2 = (await other.locator('h4').boundingBox())!
  await page.mouse.move(box2.x + 4, box2.y + 4)
  await page.mouse.down()
  await expect(other).toHaveAttribute('data-enter-held', '')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(other).not.toHaveAttribute('data-enter-held', /.*/)
  await expect(other).toHaveCSS('opacity', '1')
  await expect(other).toHaveCSS('transform', 'none')
  await page.mouse.up()
})

async function showTop(target: Locator, pixels: number) {
  await target.evaluate(async (el, visible) => {
    scrollBy({ top: el.getBoundingClientRect().top - innerHeight + visible, behavior: 'instant' })
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, pixels)
}

test('first view waits beyond the bottom sliver, then lifts once and lets keyboard focus through', async ({ page }) => {
  await holdEntrances(page)
  await finish(page)
  const heading = page.locator('#events-heading')
  await showTop(heading, 48)
  await expect(heading).toBeInViewport()
  await expect(heading).toHaveAttribute('data-enter', 'pre')
  await showTop(heading, 140)
  await intermediate(heading)
  await finish(page)
  await showTop(heading, 24)
  await expect(heading).toHaveCSS('opacity', '1')
  const card = page.locator('[data-deck-card]').first()
  await expect(card).toHaveAttribute('data-enter', 'pre')
  await card.locator('h4 a').evaluate(el => (el as HTMLElement).focus({ preventScroll: true }))
  await expect(card).not.toHaveAttribute('data-enter')
  await expect(card).toHaveCSS('opacity', '1')
})

test('rotation adapts the reveal line and bottom content remains reachable', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Resize explicitly from portrait to short landscape')
  await page.setViewportSize({ width: 390, height: 844 })
  await holdEntrances(page)
  await finish(page)
  await page.setViewportSize({ width: 568, height: 320 })
  const heading = page.locator('#events-heading')
  await showTop(heading, 24)
  await expect(heading).toHaveAttribute('data-enter', 'pre')
  await showTop(heading, 60)
  await intermediate(heading)
  await finish(page)
  const copyright = page.locator('footer > div > div:last-child')
  await page.route('https://**/*', route => route.abort())
  await copyright.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }))
  await intermediate(copyright)
  await finish(page)
  await expect(copyright).toHaveCSS('opacity', '1')
})

test('new filter actions and a replacement deck enter on first view', async ({ page }) => {
  await holdEntrances(page, '/events?fx=lite')
  await finish(page)
  const filter = page.getByRole('searchbox')
  await filter.fill('Speak Sphere')
  const actions = page.locator('.event-filter-actions')
  const card = page.locator('[data-deck-card]').first()
  await expect(card).toContainText('Speak Sphere')
  await actions.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await intermediate(actions)
  await intermediate(card)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('[data-enter]')).toHaveCount(0)
  await expect(actions).toHaveCSS('opacity', '1')
})
