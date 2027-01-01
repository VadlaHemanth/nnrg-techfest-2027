import { expect, test } from '@playwright/test'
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
  await expect(cards.locator('.event-stub')).toHaveText('NNRGHSDV')
  await page.getByRole('button', { name: 'Save Devinette' }).click()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(cards).toHaveCount(6)
  await page.getByRole('button', { name: 'Saved (1)', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText('Devinette')
  await expect(cards.locator('.event-stub')).toHaveText('NNRGHSDV')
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

test('all 31 tickets have unique department codes and scannable symbols', async ({ page }) => {
  const codes = EVENTS.map((event) => event.code)
  expect(new Set(codes).size).toBe(31)
  for (const event of EVENTS) {
    expect(event.code).toMatch(new RegExp(`^NNRG${event.dept.toUpperCase()}[A-Z0-9]+$`))
  }
  await page.goto('/events?fx=lite')
  await expect(page.locator('.event-barcode')).toHaveCount(6)
  await revealAllEvents(page)
  await expect(page.locator('.event-stub')).toHaveText(codes)
  await expect(page.locator('.event-stub .event-barcode path')).toHaveCount(31)
  await expect(page.locator('[data-deck-card="ds-paper-presentation"] .event-stub')).toHaveText('NNRGDSPP')
  await expect(page.locator('[data-deck-card="cse-pro-champs"] .event-stub')).toHaveText('NNRGCSEPC')
})

test('enlarge a ticket by touch or keyboard and return without navigating', async ({ page, isMobile }) => {
  await page.goto('/events?fx=lite')
  await page.getByRole('searchbox').fill('nnrgdspp')
  const trigger = page.getByRole('button', { name: 'Enlarge barcode NNRGDSPP for Paper Presentation' })
  await expect(trigger).toBeEnabled()
  const before = page.url()
  const dialog = page.getByRole('dialog', { name: 'Paper Presentation' })
  await trigger.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.event-barcode-large')).toHaveText('NNRGDSPP')
  await expect(dialog.locator('path')).toHaveAttribute('d', (await trigger.locator('.event-barcode path').getAttribute('d'))!)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await (isMobile ? trigger.tap() : trigger.click())
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(before)
})
