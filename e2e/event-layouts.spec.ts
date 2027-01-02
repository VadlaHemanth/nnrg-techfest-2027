import { expect, test } from '@playwright/test'
import { DEPARTMENTS } from '../src/data/departments'
import { EVENTS } from '../src/data/events'
import { revealAllEvents } from './event-deck'
import { allowTestRenderer } from './glassProbe'

test('department choices retain catalogue order, intact artwork and direct actions', async ({ page, isMobile }) => {
  await page.goto('/events?fx=lite')
  const section = page.locator('#departments')
  const cards = section.locator('[data-deck-card]')
  const choices = section.getByRole('radio')
  await expect(choices).toHaveCount(DEPARTMENTS.length + 1)
  for (const [index, dept] of [null, ...DEPARTMENTS].entries()) {
    const choice = choices.nth(index)
    await (isMobile ? choice.tap() : choice.click())
    await expect(choice).toBeChecked()
    const events = dept ? EVENTS.filter((event) => event.dept === dept.id) : EVENTS.slice(0, 6)
    await expect(cards).toHaveCount(events.length)
    await expect(section.locator('.deck-pager')).toHaveCount(0)
    expect(await cards.evaluateAll((items) => items.map((el) => {
      const poster = el.querySelector<HTMLImageElement>('.event-poster img')!
      const frame = poster.getBoundingClientRect()
      const actions = Array.from(el.querySelectorAll<HTMLAnchorElement>('.event-actions a'))
      const targets = el.querySelectorAll<HTMLElement>('.event-poster, .event-bookmark, .event-actions a')
      return {
        id: el.getAttribute('data-deck-card'),
        serial: el.querySelector('.event-stub')?.textContent,
        fit: getComputedStyle(poster).objectFit,
        ratio: Math.round(frame.width / frame.height * 100),
        draggable: poster.draggable,
        links: actions.map((link) => link.getAttribute('href')),
        accessible: Array.from(targets).every((target) =>
          target.offsetWidth >= 44 && target.offsetHeight >= 44 && target.scrollWidth <= target.clientWidth + 1,
        ),
      }
    }))).toEqual(events.map((event) => ({
      id: event.id, serial: `NNRG · ${String(event.order + 1).padStart(2, '0')}`, fit: 'contain', ratio: 178, draggable: false,
      links: [`/events/${event.id}/`, event.registerUrl], accessible: true,
    })))
  }
})

test('Saved uses the shared glass button and keeps its filter with Motion Off', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium', 'Software WebGL2 probe runs in Chromium')
  test.setTimeout(150000)
  // Limit SwiftShader to the toolbar and first poster on the desktop runner.
  if (!isMobile) await page.setViewportSize({ width: 480, height: 480 })
  await allowTestRenderer(page)
  await page.goto('/events?fx=full', { waitUntil: 'domcontentloaded' })
  // The graphics probe starts after the campus curtain, then SwiftShader compiles the glass shaders.
  const root = page.locator('html')
  await expect(root).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
  await expect(root).toHaveAttribute('data-glass-mode', 'webgl', { timeout: 45000 })
  const saved = page.locator('#departments .event-saved')
  await expect(saved).toHaveAttribute('data-glass-ready', '', { timeout: 45000 })
  await saved.press('Enter')
  await expect(saved).toHaveAttribute('aria-pressed', 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(root).toHaveAttribute('data-motion', 'off')
  await expect(root).toHaveAttribute('data-glass-mode', 'css')
  await expect(saved).not.toHaveAttribute('data-glass-host')
  await expect(saved).toHaveAttribute('aria-pressed', 'true')
  await saved.press('Space')
  await expect(page.locator('[data-deck-card]')).toHaveCount(6)
  await expect(page.locator('.event-card').first()).toHaveCSS('animation-name', 'none')
})

test('Show more is genuine glass, keeps Glass Off solid and moves focus to each new first card', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Software WebGL2 probe runs in Chromium')
  test.setTimeout(150000)
  await allowTestRenderer(page)
  await page.goto('/events?fx=full', { waitUntil: 'domcontentloaded' })
  const root = page.locator('html')
  await expect(root).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
  await expect(root).toHaveAttribute('data-glass-mode', 'webgl', { timeout: 45000 })
  const more = page.getByRole('button', { name: 'Show more' })
  await more.scrollIntoViewIfNeeded()
  await expect(more).toHaveAttribute('data-glass-ready', '', { timeout: 45000 })
  expect(await more.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe('rgb(255, 255, 255)')
  const cards = page.locator('[data-deck-card]')
  for (const count of [12, 18]) {
    await more.click()
    await expect(cards).toHaveCount(count)
    await expect(cards.nth(count - 6).locator('h4 a')).toBeFocused()
    await expect(more).toHaveAttribute('data-glass-ready', '', { timeout: 45000 })
  }
  await page.evaluate(() => localStorage.setItem('nnrg.glass.v1', 'off'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(root).toHaveAttribute('data-glass-mode', 'off', { timeout: 45000 })
  // The page is inert until the startup curtain lifts.
  await expect(root).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
  await expect(more).toHaveClass(/lite-btn-clear/)
  await expect(more).not.toHaveAttribute('data-glass-host')
  // The page keeps its history entry, including the number of shown tickets.
  await expect(more).toBeEnabled()
  const shown = await cards.count()
  await more.press('Enter')
  await expect(cards).toHaveCount(Math.min(shown + 6, 31))
  await expect(cards.nth(shown).locator('h4 a')).toBeFocused()
})

test('every ticket on screen has real glass on Details and Register, and Glass Off keeps CSS pills', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Software WebGL2 probe runs in Chromium')
  test.setTimeout(180000)
  await allowTestRenderer(page)
  const root = page.locator('html')
  const onScreen = () => page.evaluate(() => {
    const shown = [...document.querySelectorAll('[data-deck-card]')].filter((card) => {
      const box = card.getBoundingClientRect()
      return box.bottom > 80 && box.top < innerHeight - 80
    })
    return { cards: shown.length, pairs: shown.filter((card) => card.querySelectorAll('.event-actions [data-glass-ready]').length === 2).length }
  })
  const allGlass = async (label: string) => {
    await expect.poll(async () => { const { cards, pairs } = await onScreen(); return cards > 1 && cards === pairs }, { message: label, timeout: 45000 }).toBe(true)
  }
  // Record the lenses at the moment the curtain lets the visitor in.
  await page.addInitScript(() => {
    // Registered before the page's own listener, so this runs just before the curtain clears.
    addEventListener('campus:ready', () => {
      const w = window as unknown as { atOpen: number[] }
      w.atOpen = [...document.querySelectorAll('[data-deck-card]')]
        .map((card) => card.querySelectorAll('.event-actions [data-glass-ready]').length)
    }, { once: true })
  })
  await page.goto('/events?fx=full', { waitUntil: 'domcontentloaded' })
  await expect(root).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
  await expect(root).toHaveAttribute('data-glass-mode', 'webgl', { timeout: 45000 })
  // All six first tickets were drawn before the curtain lifted, not just one pair.
  expect(await page.evaluate(() => (window as unknown as { atOpen?: number[] }).atOpen)).toEqual([2, 2, 2, 2, 2, 2])
  await allGlass('initial tickets')
  const more = page.getByRole('button', { name: 'Show more' })
  await more.scrollIntoViewIfNeeded()
  await more.click()
  await expect(page.locator('[data-deck-card]')).toHaveCount(12)
  await page.locator('[data-deck-card]').nth(8).evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await allGlass('tickets after Show more')
  // Lenses stay bounded to tickets within reach: the first rows drop theirs.
  for (const count of [18, 24, 30, 31]) {
    await more.click()
    await expect(page.locator('[data-deck-card]')).toHaveCount(count)
  }
  await page.locator('[data-deck-card]').last().evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await allGlass('tickets at the end of the list')
  await expect.poll(() => page.locator('.event-actions [data-glass-host]').count()).toBeLessThan(62)
  await page.goto('/?fx=full#departments', { waitUntil: 'domcontentloaded' })
  await expect(root).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
  await page.locator('[data-deck-card]').nth(2).evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await allGlass('home tickets')
  await page.evaluate(() => localStorage.setItem('nnrg.glass.v1', 'off'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(root).toHaveAttribute('data-glass-mode', 'off', { timeout: 45000 })
  await expect(page.locator('.event-actions [data-glass-host]')).toHaveCount(0)
  await expect(page.locator('.event-actions a').first()).toBeVisible()
  await expect(page.locator('.event-actions canvas')).toHaveCount(0)
})

test('ticket artwork, codes and both CTAs fit at narrow widths and grid breakpoints', async ({ page }) => {
  await page.goto('/events?fx=lite')
  await revealAllEvents(page)
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 375, 600, 601, 768, 1119, 1120, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    const clipped = await page.locator('[data-deck-card]').evaluateAll((items) => items.flatMap((item) => {
      const card = item.getBoundingClientRect()
      const targets = item.querySelectorAll<HTMLElement>(
        '.event-art, .event-poster, .event-stub, h4, .event-bookmark, .event-actions a',
      )
      const fits = Array.from(targets).every((target) => {
        if (getComputedStyle(target).display === 'contents') return true
        const box = target.getBoundingClientRect()
        return box.left >= card.left && box.right <= card.right &&
          box.top >= card.top && box.bottom <= card.bottom &&
          target.scrollWidth <= target.clientWidth + 1
      })
      const poster = item.querySelector('.event-poster')!.getBoundingClientRect()
      const stub = item.querySelector('.event-stub')!.getBoundingClientRect()
      const [details, register] = Array.from(item.querySelectorAll('.event-actions a'), (a) => a.getBoundingClientRect())
      const separated = poster.bottom <= stub.top && details.right < register.left && details.top === register.top
      return fits && separated ? [] : [item.getAttribute('data-deck-card')]
    }))
    expect(clipped, `tickets at ${width}px`).toEqual([])
  }
})
