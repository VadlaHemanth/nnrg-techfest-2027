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
      const targets = el.querySelectorAll<HTMLElement>('.event-poster, .event-stub, .event-bookmark, .event-actions a')
      return {
        id: el.getAttribute('data-deck-card'),
        code: el.querySelector('.event-stub')?.textContent,
        fit: getComputedStyle(poster).objectFit,
        ratio: Math.round(frame.width / frame.height * 100),
        draggable: poster.draggable,
        links: actions.map((link) => link.getAttribute('href')),
        accessible: Array.from(targets).every((target) =>
          target.offsetWidth >= 44 && target.offsetHeight >= 44 && target.scrollWidth <= target.clientWidth + 1,
        ),
      }
    }))).toEqual(events.map((event) => ({
      id: event.id, code: event.code, fit: 'contain', ratio: 178, draggable: false,
      links: [`/events/${event.id}`, event.registerUrl], accessible: true,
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

test('ticket artwork, codes and both CTAs fit at narrow widths and grid breakpoints', async ({ page }) => {
  await page.goto('/events?fx=lite')
  await revealAllEvents(page)
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 375, 600, 601, 768, 1119, 1120, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    const clipped = await page.locator('[data-deck-card]').evaluateAll((items) => items.flatMap((item) => {
      const card = item.getBoundingClientRect()
      const targets = item.querySelectorAll<HTMLElement>(
        '.event-art, .event-poster, .event-stub, .event-stub span, .event-barcode, h4, .event-bookmark, .event-actions a',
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
