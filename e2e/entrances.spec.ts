import { expect, test, type Locator, type Page } from '@playwright/test'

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
  const explore = await intermediate(page.locator('.campus-actions a'))
  const reveal = await intermediate(page.locator('.hero-reveal'))
  expect(reveal).toBeGreaterThan(explore)
  await finish(page)
  await expect(page.locator('.campus-actions a')).toHaveCSS('opacity', '1')
  await expect(page.locator('#events-heading')).toHaveCSS('opacity', '0')
})

test('a first anchor jump staggers heading, count and whole tickets, then keeps them visible', async ({ page }) => {
  await holdEntrances(page)
  const heading = page.locator('#events-heading')
  const card = page.locator('[data-deck-card]').first()
  await expect(card).toHaveCSS('opacity', '0')
  await page.locator('header').getByRole('link', { name: 'Register', exact: true }).click()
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
