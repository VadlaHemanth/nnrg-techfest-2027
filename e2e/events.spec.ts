import { expect, test } from './fixtures'
import { EVENTS } from '../src/data/events'
import { revealAllEvents } from './event-deck'

for (const path of ['/events?fx=lite', '/?fx=lite']) {
  test(`only six cards and their posters load before Show more on ${path}`, async ({ page }) => {
    const posters: string[] = []
    page.on('request', (request) => {
      if (/\/media\/posters\/|res\.cloudinary\.com/.test(request.url())) {
        posters.push(new URL(request.url()).pathname)
      }
    })
    await page.goto(path)
    const cards = page.locator('#departments article')
    const more = page.getByRole('button', { name: 'Show more', exact: true })
    await expect(more).toBeEnabled()
    await expect(cards).toHaveCount(6)
    await expect(page.locator('.event-results')).toContainText('Showing 6 of 31 events')
    if (path.startsWith('/?')) expect(posters).toEqual([])

    // Walk the first batch so even a narrow viewport should have fetched all six.
    for (const image of await cards.locator('img').all()) {
      await image.scrollIntoViewIfNeeded()
      await expect(image).toHaveJSProperty('naturalWidth', 800)
    }
    await more.scrollIntoViewIfNeeded()
    await expect(cards).toHaveCount(6)
    const expected = await page.locator('[data-deck-card]').evaluateAll((items) =>
      items.map((el) => `/media/posters/${el.getAttribute('data-deck-card')}.webp`),
    )
    expect(posters.sort()).toEqual(expected.sort())

    await more.press('Enter')
    await expect(cards).toHaveCount(12)
    await expect(cards.nth(6).getByRole('link', { name: 'Tech Trio', exact: true })).toBeFocused()
    const details = cards.nth(6).getByRole('link', { name: 'Details', exact: true })
    await details.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(cards).toHaveCount(12)
    await expect(details).toBeFocused()
  })
}

test('search and Saved reach the last event without cycling or expansion', async ({ page }) => {
  await page.goto('/events?fx=lite')
  const cards = page.locator('[data-deck-card]')
  await expect(cards).toHaveCount(6)
  await expect(page.getByRole('button', { name: /^(Previous|Next) event$/ })).toHaveCount(0)
  await expect(cards.first()).toContainText('Paper Presentation')
  await page.getByRole('searchbox').fill('Devinette')
  await expect(cards).toHaveCount(1)
  await expect(cards.getByRole('link', { name: 'Register', exact: true })).toHaveAttribute(
    'href', 'https://nnrg-tech-fest-hs-devinette-2027.vercel.app',
  )
  await expect(cards.locator('.event-stub')).toHaveCount(1)
  await page.getByRole('button', { name: 'Save Devinette' }).click()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(cards).toHaveCount(6)
  await page.getByRole('button', { name: 'Saved 1', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText('Devinette')
  await expect(cards.locator('.event-stub')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
})

test('department rail, Saved and Search fit beside a complete ECE heading', async ({ page }) => {
  const fullName = 'Electronics & Communication Engineering'
  await page.goto('/departments/ece?fx=lite')
  const heading = page.getByRole('heading', { name: fullName })
  await expect(heading).toBeVisible()
  await expect(page.getByRole('radio', { name: new RegExp(fullName) })).toBeChecked()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390, 720, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    // Measure the toolbar at rest, not while its first-view entrance glides.
    await expect.poll(() => page.locator('.event-controls').evaluate((root) => document.getAnimations()
      .filter((animation) => animation.playState === 'running' && root.contains((animation.effect as KeyframeEffect | null)?.target as Node))
      .length), { timeout: 10000 }).toBe(0)
    const layout = await page.locator('.event-controls').evaluate((root) => {
      const rail = root.querySelector('[role=radiogroup]')!.getBoundingClientRect()
      const saved = root.querySelector('.event-saved')!.getBoundingClientRect()
      const search = root.querySelector('.event-search')!.getBoundingClientRect()
      const box = root.getBoundingClientRect()
      return {
        fits: rail.left >= box.left - 1 && rail.right <= box.right + 1 &&
          saved.right <= search.left && (saved.top >= rail.bottom || saved.bottom <= rail.top || saved.left >= rail.right),
        leftGap: rail.left - box.left, rightGap: box.right - search.right,
        savedGap: saved.left - rail.right,
        rows: Math.abs(saved.top - search.top) + Math.abs(rail.top - saved.top),
      }
    })
    expect(layout.fits, `toolbar at ${width}px`).toBe(true)
    if (width >= 1024) {
      expect(layout.leftGap).toBeLessThan(1)
      expect(layout.rightGap).toBeLessThan(1)
      expect(layout.savedGap).toBeLessThanOrEqual(16)
      expect(layout.rows).toBeLessThan(4)
    }
    expect(await heading.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
})

test('a delayed first poster keeps its 16:9 slot through decode', async ({ page }) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/media/posters/cse-paper-presentation.webp', async (route) => {
    await pending
    await route.continue()
  })
  await page.goto('/events?fx=lite', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await page.evaluate(() => document.fonts.ready)
  const poster = page.locator('.event-poster').first()
  const photo = poster.locator('img')
  await expect(photo).toHaveJSProperty('naturalWidth', 0)
  await expect(poster.locator('picture.wait-skeleton')).toBeVisible()
  const size = () => poster.evaluate((el) => {
    const { width, height } = el.getBoundingClientRect()
    return { width, height }
  })
  const before = await size()
  expect(before.width / before.height).toBeCloseTo(16 / 9, 2)
  release()
  await expect(photo).toHaveJSProperty('naturalWidth', 800)
  await expect(poster.locator('picture.wait-skeleton')).toHaveCount(0)
  await expect(photo).toHaveCSS('opacity', '1')
  expect(await size()).toEqual(before)
})

const serial = (order: number) => `NNRG · ${String(order + 1).padStart(2, '0')}`

test('every ticket carries an inert E2 stripe with its catalogue serial', async ({ page, isMobile }) => {
  for (const theme of ['light', 'dark']) {
    await page.goto(`/events?theme=${theme}&fx=lite`)
    await revealAllEvents(page)
    const stubs = page.locator('.event-stub')
    await expect(stubs).toHaveText(EVENTS.map((event) => serial(event.order)))
    await expect(page.locator('.event-barcode, .event-barcode-large, [role=dialog], .event-stub svg, .event-stub img')).toHaveCount(0)
    const info = await stubs.evaluateAll((items) => items.map((el) => {
      const style = getComputedStyle(el)
      const bars = getComputedStyle(el, '::after')
      const range = document.createRange()
      range.selectNodeContents(el)
      const label = range.getBoundingClientRect()
      const box = el.getBoundingClientRect()
      return {
        hidden: el.getAttribute('aria-hidden'),
        tab: el.hasAttribute('tabindex'),
        children: el.children.length,
        events: style.pointerEvents,
        stripes: bars.backgroundImage.startsWith('repeating-linear-gradient'),
        ink: style.color,
        // The stripe fills the rest of the row beside the serial, or sits
        // above a centred serial once the ticket stacks on phones.
        beside: label.right < box.right - 40 && Math.abs(label.top + label.bottom - box.top - box.bottom) < 4,
        stacked: label.top >= box.top + 13 && Math.abs(label.left + label.right - box.left - box.right) < 4,
        fits: el.scrollWidth <= el.clientWidth + 1,
      }
    }))
    const ink = theme === 'dark' ? 'rgb(255, 45, 59)' : 'rgb(0, 0, 0)'
    for (const item of info) {
      expect(item).toMatchObject({ hidden: 'true', tab: false, children: 0, events: 'none', stripes: true, ink, fits: true })
      expect(isMobile ? item.stacked : item.beside).toBe(true)
    }
  }
  await page.goto('/events?fx=lite')
  const before = page.url()
  await page.locator('.event-stub').first().click({ force: true })
  await expect(page).toHaveURL(before)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('ticket serials follow the catalogue through filters, search and Show more', async ({ page }) => {
  await page.goto('/events?fx=lite')
  const show = page.getByRole('button', { name: 'Show more' })
  const cards = page.locator('[data-deck-card]')
  await expect(cards).toHaveCount(6)
  await show.click()
  await expect(cards).toHaveCount(12)
  const seventh = EVENTS[6]
  await expect(cards.nth(6).locator('.event-stub')).toHaveText(serial(seventh.order))
  await page.getByRole('searchbox').fill(EVENTS[30].name)
  await expect(cards.first().locator('.event-stub')).toHaveText(serial(EVENTS[30].order))
  await page.goto(`/events?dept=${EVENTS[30].dept}&fx=lite`)
  // Department views show every ticket at once.
  const last = cards.filter({ has: page.getByRole('link', { name: EVENTS[30].name, exact: true }) })
  await expect(last.locator('.event-stub')).toHaveText(serial(EVENTS[30].order))
})

test('switching short and long departments keeps the tabs and first cards still', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop scroll anchoring regression')
  for (const path of ['/?fx=lite#departments', '/events?fx=lite']) {
    await page.goto(path)
    await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 30000 })
    const controls = page.locator('#departments .event-controls')
    await controls.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 120))
    // Let the first-view entrances of the controls and tickets settle, so a
    // click never lands on a moving target and Playwright never re-scrolls.
    await expect.poll(() => page.evaluate(() => document.getAnimations()
      .filter((animation) => animation.playState === 'running' && (animation.effect as KeyframeEffect | null)?.target?.closest?.('#departments'))
      .length), { timeout: 10000 }).toBe(0)
    // Startup scroll handling can land after a cold load; settle, then measure.
    await controls.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 120))
    await page.waitForTimeout(300)
    const where = () => page.evaluate(() => ({
      y: Math.round(scrollY),
      tabs: Math.round(document.querySelector('#departments .event-controls')!.getBoundingClientRect().top),
    }))
    const before = await where()
    const rail = page.locator('#departments [role=radio]')
    // H&S is the shortest group; AI & ML, CSE and DS are long ones.
    for (const name of ['H&S', 'AI & ML', 'Civil', 'CSE', 'H&S', 'DS']) {
      await rail.filter({ hasText: name }).first().click()
      await expect(rail.filter({ hasText: name }).first()).toHaveAttribute('aria-checked', 'true')
      await page.waitForTimeout(400)
      expect(await where(), `${path} after ${name}`).toEqual(before)
    }
    // The keyboard path through the same radio group.
    await rail.filter({ hasText: 'DS' }).first().focus()
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) {
      await page.keyboard.press(key)
      await page.waitForTimeout(300)
      expect(await where(), `${path} after ${key}`).toEqual(before)
    }
  }
})

test('ticket titles change colour only on hover and press, and keep a keyboard outline', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium', 'Forces pseudo states through the Chromium DevTools protocol')
  for (const theme of ['light', 'dark']) {
    await page.goto(`/events?fx=lite&theme=${theme}`)
    // The page is inert until the opening sweep has finished.
    await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 30000 })
    const title = page.locator('.event-card h4 a').nth(1)
    await expect(title).toBeVisible()
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument')
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.event-card h4 a' })
    const rest = await title.evaluate((el) => getComputedStyle(el).color)
    for (const state of ['hover', 'active']) {
      await cdp.send('CSS.forcePseudoState', { nodeId: nodeIds[1], forcedPseudoClasses: [state] })
      const look = await title.evaluate((el) => {
        const style = getComputedStyle(el)
        return { fill: style.backgroundImage, line: style.textDecorationLine, color: style.color }
      })
      expect(look, `${theme} ${state}`).toMatchObject({ fill: 'none', line: 'none' })
      // Touch screens have no hover colour; fine pointers take the accent.
      if (state === 'hover' && !isMobile) expect(look.color, `${theme} hover colour`).not.toBe(rest)
    }
    await cdp.send('CSS.forcePseudoState', { nodeId: nodeIds[1], forcedPseudoClasses: [] })
    await cdp.detach()
    // Keyboard focus still shows the shared outline, without an underline.
    await page.locator('.event-card h4 a').first().focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    const focused = page.locator('.event-card h4 a:focus-visible')
    await expect(focused).toHaveCount(1)
    expect(await focused.evaluate((el) => {
      const style = getComputedStyle(el)
      return [style.outlineStyle, style.textDecorationLine]
    })).toEqual(['solid', 'none'])
  }
})
