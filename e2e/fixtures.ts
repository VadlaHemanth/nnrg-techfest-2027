import { test as base, type Page } from '@playwright/test'

export * from '@playwright/test'

type Via = 'pointer' | 'keys' | 'button'

/**
 * Open the site the way a visitor does: wait until the curtain offers the
 * slider, then slide it (a real pointer drag by default). Returns at once
 * when no curtain is up, as after a history step within the same document.
 */
export async function slideToOpen(page: Page, { via = 'pointer', timeout = 60000 }: { via?: Via; timeout?: number } = {}) {
  await page.waitForFunction(() => {
    const root = document.documentElement
    return !root.hasAttribute('data-campus-loading') || ['slide', 'plain'].includes(root.dataset.campusGate ?? '')
  }, null, { timeout })
  const state = await page.evaluate(() => document.documentElement.dataset.campusGate)
  if (!state) return
  if (state === 'plain') {
    await page.locator('#campus-open').click()
    return
  }
  const slider = page.locator('#campus-gate-slot').getByRole('slider', { name: 'Slide to open' })
  if (via === 'keys') {
    await slider.focus()
    await page.keyboard.press('End')
  } else if (via === 'button') {
    await page.getByRole('button', { name: 'Open without sliding' }).click()
  } else {
    const box = (await page.locator('#campus-gate-slot :is(.campus-slide, .campus-plain-slide)').boundingBox())!
    const y = box.y + box.height / 2
    const from = box.x + box.height / 2
    const to = box.x + box.width - box.height / 2 + 6
    await page.mouse.move(from, y)
    await page.mouse.down()
    for (let i = 1; i <= 12; i++) await page.mouse.move(from + ((to - from) * i) / 12, y)
    // Hold at the end until the gate confirms, as a finger does.
    await page.waitForFunction(() => document.documentElement.dataset.campusGate !== 'slide', null, { timeout })
    await page.mouse.up()
    // Leave the pointer where a fresh page has it, off the content.
    await page.mouse.move(0, 0)
  }
}

type Options = { autoOpen: boolean }

// Specs that are not about the curtain open it as a visitor would after each
// new document. Curtain specs set `test.use({ autoOpen: false })`.
export const test = base.extend<Options>({
  autoOpen: [true, { option: true }],
  page: async ({ page, autoOpen }, provide) => {
    if (autoOpen) {
      for (const name of ['goto', 'reload', 'goBack', 'goForward'] as const) {
        const original = page[name].bind(page) as (...args: unknown[]) => Promise<unknown>
        Object.assign(page, {
          [name]: async (...args: unknown[]) => {
            const response = await original(...args)
            const options = args.find((arg): arg is { waitUntil?: string } => typeof arg === 'object' && arg !== null)
            if (options?.waitUntil !== 'commit') await slideToOpen(page)
            return response
          },
        })
      }
    }
    await provide(page)
  },
})
