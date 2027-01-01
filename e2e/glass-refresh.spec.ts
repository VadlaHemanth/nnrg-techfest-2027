import { expect, test } from '@playwright/test'
import { allowTestRenderer } from './glassProbe'

test('refresh waits for GPU warm-up even after a gesture and releases only discarded contexts', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'WebGL2 fence and context lifecycle')
  await allowTestRenderer(page)
  await page.addInitScript(() => {
    // A tap on the welcome screen must not force the first real canvas copy.
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true } })
    const gl = WebGL2RenderingContext.prototype
    const status = gl.getSyncParameter
    const extension = gl.getExtension
    const draw = CanvasRenderingContext2D.prototype.drawImage
    const sheets = new WeakSet<HTMLCanvasElement>()
    let copies = 0
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof draw>) {
      if (args[0] instanceof HTMLCanvasElement && sheets.has(args[0])) copies++
      draw.apply(this, args)
    } as typeof draw
    let holding = true
    let waiting = false
    gl.getSyncParameter = function (sync, name) {
      if (holding && name === this.SYNC_STATUS) {
        if (!waiting) {
          waiting = true
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const root = document.documentElement
            if (!copies && root.hasAttribute('data-campus-loading') && !document.querySelector('[data-glass-ready]')) {
              root.dataset.waitedForGpu = 'yes'
            }
            holding = false
          }))
        }
        return this.UNSIGNALED
      }
      return status.call(this, sync, name)
    }
    gl.getExtension = function (this: WebGL2RenderingContext, name: string) {
      const ext = extension.call(this, name)
      if (name !== 'WEBGL_lose_context' || !ext) return ext
      if (this.canvas instanceof HTMLCanvasElement) sheets.add(this.canvas)
      const lose = ext.loseContext.bind(ext)
      ext.loseContext = () => {
        sessionStorage.setItem('releases', String(Number(sessionStorage.getItem('releases')) + 1))
        lose()
      }
      return ext
    } as typeof extension
    window.addEventListener('campus:ready', () => {
      const hosts = [...document.querySelectorAll<HTMLElement>('[data-glass-host]')]
        .filter(host => host.offsetWidth && host.offsetHeight)
      if (copies && hosts.length && hosts.every(host => host.hasAttribute('data-glass-ready'))) {
        document.documentElement.dataset.drewBeforeReady = 'yes'
      }
    })
  })
  await page.goto('/?fx=full', { waitUntil: 'domcontentloaded' })
  const root = page.locator('html')
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(root).toHaveAttribute('data-drew-before-ready', 'yes', { timeout: 35000 })
    await expect(root).toHaveAttribute('data-waited-for-gpu', 'yes')
    await expect(root).toHaveAttribute('data-glass-mode', 'webgl')
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    })
    expect(await page.evaluate(() => Number(sessionStorage.getItem('releases')))).toBe(attempt)
  }
})

test('detached engine loss before first paint releases the curtain on CSS controls', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'WebGL2 context loss')
  await allowTestRenderer(page)
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const link = gl.linkProgram
    let lost = false
    gl.linkProgram = function (program) {
      link.call(this, program)
      if (lost) return
      lost = true
      this.getExtension('WEBGL_lose_context')!.loseContext()
      document.documentElement.dataset.lostDuringLink = 'yes'
    }
  })
  await page.goto('/events?fx=full', { waitUntil: 'domcontentloaded' })
  const root = page.locator('html')
  await expect(root).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('header [aria-label^="Liquid Glass"]:visible')).toBeEnabled()
  await expect(root).toHaveAttribute('data-lost-during-link', 'yes')
  await expect(root).not.toHaveAttribute('data-campus-timed-out', '')
  await expect(root).toHaveAttribute('data-glass-mode', 'css')
  await expect(page.locator('[data-glass-host]')).toHaveCount(0)
})
