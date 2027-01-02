import { expect, test } from './fixtures'
import type { Locator } from '@playwright/test'
import { allowTestRenderer } from './glassProbe'

async function expectNoWash(control: Locator) {
  const surface = () => control.evaluate(el => {
    const style = getComputedStyle(el)
    return [style.backgroundColor, style.backgroundImage, style.boxShadow]
  })
  const before = await surface()
  await control.hover()
  await expect.poll(surface).toEqual(before)
}

test('header settings fit and never add a hover fill in either theme', async ({ page, isMobile, browserName }) => {
  test.skip(isMobile || browserName !== 'chromium', 'Resize a fine pointer across both header layouts')
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 32, bottom: 14 } })
  await page.goto('/events?fx=lite')
  const header = page.locator('header')
  const theme = header.getByRole('button', { name: /^Switch to .* glass theme/ })
  const motion = header.getByRole('switch', { name: /^Motion/ })
  const open = header.getByRole('button', { name: 'Open navigation menu' })
  for (const mode of ['dark', 'light']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
    await expect(page.locator('#campus-loader')).toBeHidden()
    for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 568], [568, 320]]) {
      await page.setViewportSize({ width, height })
      const compact = width < 1024
      const glass = header.getByRole(compact ? 'button' : 'switch', { name: /^Liquid Glass/ })
      await expect(glass).toHaveCount(1)
      await expect(motion).toHaveCount(compact ? 0 : 1)
      await expect(theme).toHaveCount(1)
      await expect(open).toHaveCount(1)
      const row = header.locator('a:visible, button:visible')
      await expect(row).toHaveCount(compact ? 5 : 10)
      const fits = await row.evaluateAll(items => {
        const boxes = items.map(el => el.getBoundingClientRect())
        return boxes.every((r, i) => r.top >= 32 && r.left >= 0 && r.right <= innerWidth &&
          (!i || r.left >= boxes[i - 1].right))
      })
      expect(fits, `${width}px ${mode}`).toBe(true)
      if (compact) await expect(theme).toHaveCSS('width', '44px')
      await page.mouse.move(1, 1)
      await expectNoWash(theme)
      await expectNoWash(glass)
      if (compact) await open.press('Enter')
      await expect(motion).toHaveAttribute('aria-checked', 'true')
      await expectNoWash(motion)
      if (compact) {
        await motion.focus()
        await expect(motion).toBeInViewport({ ratio: 1 })
        await page.keyboard.press('Escape')
        await expect(open).toBeFocused()
      }
    }
    if (mode === 'dark') {
      await theme.click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
      await expect(page.locator('html')).not.toHaveAttribute('data-theme-sweep')
    }
  }
})

test('compact Glass menu has one keyboard Motion setting, with focus restored across renderers', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || isMobile, 'Exercise the shared WebGL engine at compact width')
  await page.setViewportSize({ width: 390, height: 844 })
  await allowTestRenderer(page)
  await page.goto('/events?fx=full', { waitUntil: 'domcontentloaded' })
  const root = page.locator('html')
  await expect(page.locator('#campus-loader')).toBeHidden({ timeout: 35000 })
  await expect(root).toHaveAttribute('data-glass-mode', 'webgl')
  const menu = page.getByRole('button', { name: 'Open navigation menu' })
  await menu.press('Enter')
  const motion = page.getByRole('menuitemcheckbox', { name: 'Motion On' })
  await expect(motion).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('End')
  await expect(motion).toBeFocused()
  await expect(motion).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await page.keyboard.press('Space')
  await expect(root).toHaveAttribute('data-motion', 'off')
  await expect(menu).toBeFocused()
  await menu.press('Enter')
  await page.getByRole('switch', { name: 'Motion Off' }).press('Space')
  await expect(root).toHaveAttribute('data-motion', 'on')
  await expect(root).toHaveAttribute('data-glass-mode', 'webgl')
  await expect(menu).toBeFocused()
})
