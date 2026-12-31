import type { Page } from '@playwright/test'

// Exercise the real shared WebGL engine with the test browser's software GPU.
// Only the probe result is simulated. No production query bypass is needed.
export async function allowTestRenderer(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
    class SuccessfulProbe {
      onmessage?: (event: MessageEvent) => void
      timer = window.setTimeout(() => this.onmessage?.(new MessageEvent('message', { data: true })), 0)
      terminate() { clearTimeout(this.timer) }
    }
    Object.defineProperty(window, 'Worker', { value: SuccessfulProbe })
  })
}
