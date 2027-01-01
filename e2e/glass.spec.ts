import { expect, test, type Page } from '@playwright/test'
import { allowTestRenderer } from './glassProbe'

const control = (page: Page) => page.locator('header [aria-label^="Liquid Glass"]:visible')

async function openEvents(page: Page, query = '') {
  await page.goto('/events' + query, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html[data-glass-mode]')).not.toHaveAttribute('data-campus-loading', '')
  await expect(control(page)).toBeEnabled()
}

async function turn(page: Page, to: 'dark' | 'light', mobile: boolean, timeout?: number) {
  if (mobile) {
    await page.getByRole('button', { name: 'Open navigation menu' }).tap()
    await page.getByText(/^Theme: (Light|Dark) Glass$/).first().tap()
  } else {
    await page.getByRole('button', { name: `Switch to ${to} glass theme` }).click()
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', to, { timeout })
}

test('a failed page context leaves an interactive CSS switch and does not retry on refresh with Off saved', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 2 })
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 })
    Object.defineProperty(window, 'Worker', { value: undefined })
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type.startsWith('webgl')) {
        document.documentElement.dataset.probed = 'yes'
        return null
      }
      return original.apply(this, [type, ...args] as Parameters<typeof original>)
    }
  })
  const heavy: string[] = []
  page.on('request', request => {
    if (/\/(engine-|glass-(button|dialog|layer|sweep)-)/.test(request.url())) heavy.push(request.url())
  })
  await openEvents(page, '?fx=full')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-probed', 'yes')
  await expect(html).toHaveAttribute('data-glass-mode', 'css')
  const toggle = control(page)
  const state = isMobile ? 'aria-pressed' : 'aria-checked'
  await expect(toggle).toHaveAttribute(state, 'true')
  await expect(toggle).toContainText('On')
  await expect(toggle).toHaveAccessibleName(/Liquid Glass On.*Lightweight/)
  const details = page.getByRole('link', { name: 'Details', exact: true }).first()
  await details.focus()
  await expect.poll(() => details.evaluate(el => getComputedStyle(el, '::before').opacity)).toBe('1')
  await toggle.click()
  await expect(toggle).toHaveAttribute(state, 'false')
  await expect(html).toHaveAttribute('data-glass-mode', 'off')
  await expect(html).toHaveAttribute('data-motion', 'on')
  await expect.poll(() => details.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none')
  await page.reload()
  await expect(toggle).toContainText('Off')
  await details.click()
  await expect(page.locator('.nnrg-native-dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(html).not.toHaveAttribute('data-probed', 'yes')
  await toggle.click()
  await expect(html).toHaveAttribute('data-glass-mode', 'css')
  await expect(html).toHaveAttribute('data-probed', 'yes')
  await expect(toggle).toHaveAttribute(state, 'true')
  expect(heavy).toEqual([])
})

test('a worker success cannot override a failed engine context', async ({ page }) => {
  await allowTestRenderer(page)
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl2') {
        document.documentElement.dataset.failedEngine = 'yes'
        throw new Error('Context refused')
      }
      return original.apply(this, [type, ...args] as Parameters<typeof original>)
    }
  })
  await openEvents(page)
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-failed-engine', 'yes')
  await expect(html).toHaveAttribute('data-glass-mode', 'css')
  await control(page).click()
  await expect(html).toHaveAttribute('data-glass-mode', 'off')
  await control(page).click()
  await expect(html).toHaveAttribute('data-glass-mode', 'css')
  await expect(page.locator('[data-glass-host]')).toHaveCount(0)
})

for (const transition of ['native', 'absent', 'throwing']) {
  test(`CSS sweep travels down both ways with View Transitions ${transition}`, async ({ page, isMobile }) => {
    await page.addInitScript((mode) => {
      if (mode !== 'native') {
        Object.defineProperty(document, 'startViewTransition', {
          value: mode === 'absent' ? undefined : () => { throw new Error('Skipped') },
        })
      }
      document.addEventListener('animationstart', event => {
        if (!['nnrg-theme-top-clip', 'nnrg-theme-band'].includes(event.animationName)) return
        const root = document.documentElement
        root.dataset.bands = (root.dataset.bands || '') + root.dataset.theme
        root.dataset.bandLayer = event.pseudoElement || 'standalone'
      })
    }, transition)
    await openEvents(page, '?fx=lite')
    if (transition === 'absent') {
      // Simulate a late compositor start beyond the old 900ms cleanup timer.
      await page.addStyleTag({ content: '.nnrg-theme-sweep-band { animation-delay: 1s }' })
    }
    const html = page.locator('html')
    const native = await page.evaluate(() => typeof document.startViewTransition === 'function')
    await expect(html).not.toHaveAttribute('data-bands')
    for (const theme of ['light', 'dark'] as const) {
      await turn(page, theme, isMobile)
      await expect(html).toHaveAttribute('data-bands', theme === 'light' ? 'light' : 'lightdark')
      await expect(html).toHaveAttribute('data-band-layer', transition === 'native' && native
        ? '::view-transition-new(root)' : 'standalone')
      await expect(page.locator('.nnrg-theme-sweep-band, html[data-theme-sweep]')).toHaveCount(0)
      await expect(page.locator('header [inert]')).toHaveCount(0)
      expect(await page.evaluate(() => localStorage.getItem('nnrg.theme.v1'))).toBe(theme)
      if (theme === 'light') await control(page).click()
    }
  })
}

test('motion and transparency preferences keep the glass choice accessible', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const match = window.matchMedia.bind(window)
    window.matchMedia = query => {
      if (!query.includes('prefers-reduced-transparency')) return match(query)
      const media = match('not all')
      window.addEventListener('reduce-transparency', () => {
        media.dispatchEvent(new MediaQueryListEvent('change', { matches: true }))
      })
      return media
    }
  })
  await openEvents(page, '?fx=full')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-motion', 'off')
  await expect(html).toHaveAttribute('data-glass-mode', 'css')
  await expect(control(page)).toHaveAccessibleName(/Still effects/)
  await turn(page, 'light', isMobile)
  await expect(page.locator('.nnrg-theme-sweep-band, [data-sweep-band]')).toHaveCount(0)
  await page.evaluate(() => window.dispatchEvent(new Event('reduce-transparency')))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(html).toHaveAttribute('data-motion', 'on')
  await expect(html).toHaveAttribute('data-glass-mode', 'opaque')
  await expect(control(page)).toHaveAccessibleName(/Solid controls/)
  await expect(page.locator('.event-input')).toHaveCSS('backdrop-filter', 'none')
  await control(page).click()
  await expect(html).toHaveAttribute('data-glass-mode', 'off')
  await control(page).click()
  await expect(html).toHaveAttribute('data-glass-mode', 'opaque')
  await expect(page.locator('[data-glass-host]')).toHaveCount(0)
})

test('the shared engine survives toggles, plays both reference bands and falls back on real context loss', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium', 'WebGL2 test browser')
  // At 3x DPR SwiftShader draws the real menu and both full-screen sweeps on the CPU.
  test.setTimeout(240000)
  await allowTestRenderer(page)
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    const contexts = new Set<WebGL2RenderingContext>()
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      const ctx = original.apply(this, [type, ...args] as Parameters<typeof original>)
      if (type === 'webgl2' && ctx instanceof WebGL2RenderingContext) {
        contexts.add(ctx)
        document.documentElement.dataset.contexts = String(contexts.size)
      }
      return ctx
    }
    window.addEventListener('lose-engine', () => {
      const engine = [...contexts][0]
      engine.getExtension('WEBGL_lose_context')!.loseContext()
    })
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLCanvasElement) || !node.hasAttribute('data-sweep-band')) continue
          const root = document.documentElement
          root.dataset.sweeps = (root.dataset.sweeps || '') + root.dataset.theme
        }
      }
    }).observe(document, { subtree: true, childList: true })
  })
  await openEvents(page)
  const html = page.locator('html')
  const ready = page.locator('header [data-glass-ready]').first()
  const toggle = () => isMobile ? control(page).tap() : control(page).click()
  await expect(ready).toBeVisible({ timeout: 60000 })
  await expect(html).toHaveAttribute('data-glass-mode', 'webgl')
  await toggle()
  await expect(page.locator('[data-glass-host]')).toHaveCount(0)
  await toggle()
  await expect(ready).toBeVisible({ timeout: 30000 })
  await expect(html).toHaveAttribute('data-contexts', '1')
  // Idle loading the chunk must not play a hidden sweep or save a theme.
  await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('/glass-sweep-')))
  await expect(html).not.toHaveAttribute('data-sweeps')
  expect(await page.evaluate(() => localStorage.getItem('nnrg.theme.v1'))).toBeNull()
  for (const theme of ['light', 'dark'] as const) {
    await turn(page, theme, isMobile, 60000)
    await expect(html).toHaveAttribute('data-sweeps', theme === 'light' ? 'dark' : 'darklight')
    await expect(page.locator('[data-sweep-band], [data-glass-gather], html[data-sweep], header [inert]')).toHaveCount(0, { timeout: 60000 })
  }
  await page.evaluate(() => window.dispatchEvent(new Event('lose-engine')))
  await expect(html).toHaveAttribute('data-glass-mode', 'css')
  await expect(page.locator('[data-glass-host]')).toHaveCount(0)
  await toggle()
  await toggle()
  await expect(html).toHaveAttribute('data-glass-mode', 'css')
  await expect(html).toHaveAttribute('data-motion', 'on')
})

test('slow switch shows a star status until the probe settles without moving focus or scroll', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nnrg.glass.v1', 'off')
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
    class HeldProbe {
      onmessage?: (event: MessageEvent) => void
      constructor() {
        window.addEventListener('finish-probe', () => this.onmessage?.(new MessageEvent('message', { data: false })))
      }
      terminate() {}
    }
    Object.defineProperty(window, 'Worker', { value: HeldProbe })
  })
  await openEvents(page)
  await page.evaluate(() => scrollTo(0, 125))
  const before = await page.evaluate(() => scrollY)
  const toggle = control(page)
  await toggle.press('Space')
  const feedback = page.locator('.switch-feedback')
  await expect(feedback).toHaveCSS('opacity', '1')
  await expect(feedback).toHaveCSS('pointer-events', 'none')
  await expect(feedback).toContainText('Liquid Glass')
  await page.evaluate(() => window.dispatchEvent(new Event('finish-probe')))
  await expect(feedback).toHaveCount(0)
  await expect(toggle).toBeFocused()
  await expect(page.locator('html')).toHaveAttribute('data-glass-mode', 'css')
  expect(await page.evaluate(() => scrollY)).toBe(before)
})
