import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// A filter is applied in a router transition, so the old value can stay selected for a moment
// after a release. Emulate a slow host: the click that chooses an option reaches the app late.
async function slowCommit(page: Page, ms: number) {
  await page.addInitScript((delay) => {
    localStorage.setItem('nnrg.welcome.v1', 'seen')
    let replaying = false
    document.addEventListener(
      'click',
      (event) => {
        const el = (event.target as Element | null)?.closest?.('#departments [role=radio]') as HTMLElement | null
        if (!el || replaying) return
        event.stopImmediatePropagation()
        event.preventDefault()
        window.setTimeout(() => {
          replaying = true
          el.click()
          replaying = false
        }, delay)
      },
      true,
    )
  }, ms)
}

test('a dragged tab never springs back to the old option while the choice commits', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Mouse drag')
  await slowCommit(page, 450)
  await page.goto('/events?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 30000 })
  const rail = page.locator('#departments [role=radiogroup]').first()
  const radio = (name: string) => rail.getByRole('radio', { name, exact: false }).first()
  await rail.scrollIntoViewIfNeeded()
  await radio('Civil').click()
  await expect(radio('Civil')).toHaveAttribute('aria-checked', 'true', { timeout: 10000 })
  await page.waitForTimeout(700)

  const from = (await radio('Civil').boundingBox())!
  const to = (await radio('AI & ML').boundingBox())!
  const ax = from.x + from.width / 2
  const zx = to.x + to.width / 2
  const y = from.y + from.height / 2

  await page.evaluate(() => {
    const w = window as unknown as { __s: number[][]; __checked: number[]; __sy: number }
    w.__s = []
    w.__checked = []
    w.__sy = scrollY
    const root = document.querySelector('#departments [role=radiogroup]')!
    const tick = () => {
      const mark = root.querySelector<HTMLElement>('.tab-indicator') ?? root.querySelector<HTMLElement>('[data-glass-highlight]')
      const r = mark?.getBoundingClientRect()
      if (r && r.width > 2) w.__s.push([performance.now(), r.left + r.width / 2])
      w.__checked.push(root.querySelectorAll('[aria-checked=true]').length)
      if (w.__s.length < 600) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.mouse.move(ax, y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(ax + ((zx - ax) * i) / 12, y)
    await page.waitForTimeout(24)
  }
  await page.waitForTimeout(150)
  const released = await page.evaluate(() => performance.now())
  await page.mouse.up()
  // A layout change while the choice is still committing (results, scrollbar, fonts) re-measures the rail.
  await page.waitForTimeout(120)
  await rail.evaluate((el) => { el.style.minWidth = el.getBoundingClientRect().width + 12 + 'px' })
  await page.waitForTimeout(1500)

  await expect(radio('AI & ML')).toHaveAttribute('aria-checked', 'true')
  const { s, checked, sy } = await page.evaluate(() => {
    const w = window as unknown as { __s: number[][]; __checked: number[]; __sy: number }
    return { s: w.__s, checked: w.__checked, sy: scrollY - w.__sy }
  })
  // Exactly one selected option on every frame, and the page stays put.
  expect(Math.max(...checked)).toBe(1)
  expect(Math.min(...checked)).toBe(1)
  expect(Math.abs(sy)).toBeLessThan(2)
  // After the release the indicator only closes on the chosen option. It never goes back toward
  // the old one, however long the commit takes.
  const target = zx
  const after = s.filter(([t]) => t >= released).map(([, x]) => Math.abs(x - target))
  expect(after.length).toBeGreaterThan(5)
  const start = after[0]
  expect(Math.max(...after)).toBeLessThanOrEqual(start + 3)
  expect(after[after.length - 1]).toBeLessThan(3)
})

test('quick keyboard changes always end on the last option', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nnrg.welcome.v1', 'seen'))
  await page.goto('/events?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 30000 })
  const rail = page.locator('#departments [role=radiogroup]').first()
  await rail.scrollIntoViewIfNeeded()
  await rail.locator('[role=radio][aria-checked=true]').focus()
  const y0 = await page.evaluate(() => scrollY)
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await expect(rail.locator('[aria-checked=true]')).toHaveCount(1)
  await expect(rail.locator('[aria-checked=true]')).toContainText(/CSE/)
  await page.waitForTimeout(600)
  expect(Math.abs((await page.evaluate(() => scrollY)) - y0)).toBeLessThan(2)
})
