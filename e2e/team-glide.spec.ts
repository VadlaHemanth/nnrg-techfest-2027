import { expect, test, type Page } from '@playwright/test'

const open = async (page: Page, dark = false) => {
  if (dark) await page.addInitScript(() => localStorage.setItem('nnrg-theme', 'dark'))
  await page.goto('/?fx=lite&qa=1')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await page.locator('#team').evaluate(e => e.scrollIntoView({ behavior: 'instant', block: 'start' }))
  await expect(page.locator('.team-glide')).toHaveCSS('opacity', '1')
}

// Samples the page every frame and records name changes, highlight position and crossfade opacity.
const sample = (page: Page, ms: number) =>
  page.evaluate(async duration => {
    const out: { t: number; name: string; y: number; fade: number; faq: number }[] = []
    const t0 = performance.now()
    const faq = document.querySelector('#faq')
    while (performance.now() - t0 < duration) {
      await new Promise(requestAnimationFrame)
      const glide = document.querySelector('.team-glide') as HTMLElement
      const name = document.querySelector('.team-billing strong')!.getAttribute('data-name')!
      const ghost = document.querySelector('.team-scene.is-out')
      out.push({
        t: performance.now() - t0,
        name,
        y: new DOMMatrixReadOnly(getComputedStyle(glide).transform).m42,
        fade: ghost ? Number(getComputedStyle(ghost).opacity) : -1,
        faq: faq ? faq.getBoundingClientRect().top - document.querySelector('#team')!.getBoundingClientRect().top : 0,
      })
    }
    return out
  }, ms)

test('spotlight advances every 2.5s, glides between rows and cross-fades names', async ({ page }) => {
  test.setTimeout(60000)
  await open(page)
  const rows = await sample(page, 9000)
  const changes = rows.filter((r, i) => i && r.name !== rows[i - 1].name).map(r => r.t)
  expect(changes.length).toBeGreaterThanOrEqual(3)
  const gaps = changes.slice(1).map((t, i) => t - changes[i])
  console.log('CADENCE', JSON.stringify(gaps.map(Math.round)))
  for (const gap of gaps) {
    expect(gap).toBeGreaterThan(2300)
    expect(gap).toBeLessThan(2900)
  }
  const ys = [...new Set(rows.map(r => Math.round(r.y)))]
  expect(ys.length).toBeGreaterThan(changes.length + 3)
  expect(rows.some(r => r.fade > 0.05 && r.fade < 0.95)).toBe(true)
  expect(new Set(rows.map(r => Math.round(r.faq))).size).toBe(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('manual choice is immediate, pause holds, play resumes', async ({ page }) => {
  test.setTimeout(60000)
  await open(page)
  const rows = page.locator('[data-team-card] button')
  await rows.nth(2).click()
  await expect(rows.nth(2)).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('.team-billing strong')).toHaveAttribute('data-name', /.+/)
  await page.locator('.team-rotation').click()
  const held = await page.locator('.team-billing strong').getAttribute('data-name')
  await page.mouse.move(0, 0)
  await page.waitForTimeout(3200)
  await expect(page.locator('.team-billing strong')).toHaveAttribute('data-name', held!)
  await page.locator('.team-rotation').click()
  await page.locator('.team-stage').evaluate(e => e.scrollIntoView({ behavior: 'instant', block: 'center' }))
  await page.mouse.move(1, 1)
  await expect(page.locator('.team-billing strong')).not.toHaveAttribute('data-name', held!, { timeout: 8000 })
})

for (const dark of [false, true]) {
  test(`reduced motion snaps without a second name${dark ? ' (dark)' : ''}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, dark)
    const rows = page.locator('[data-team-card] button')
    await rows.nth(3).click()
    await expect(page.locator('.team-scene.is-out')).toHaveCount(0)
    await expect(page.locator('.team-glide')).toHaveCSS('transition-duration', '0s')
    const y = await page.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.team-glide')!).transform).m42)
    const top = await page.evaluate(() => {
      const li = document.querySelector('.team-spread [aria-current]')!.closest('li')!
      return li.getBoundingClientRect().top - document.querySelector('.team-spread')!.getBoundingClientRect().top
    })
    expect(Math.abs(y - top)).toBeLessThan(1.5)
  })
}
