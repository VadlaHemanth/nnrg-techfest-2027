import { expect, type Page } from '@playwright/test'

export async function revealAllEvents(page: Page) {
  const cards = page.locator('[data-deck-card]')
  const more = page.getByRole('button', { name: 'Show more', exact: true })
  await expect(cards).toHaveCount(6)
  for (const count of [12, 18, 24, 30, 31]) {
    await more.click()
    await expect(cards).toHaveCount(count)
  }
  await expect(more).toHaveCount(0)
  await expect(page.locator('.event-results')).toContainText('Showing 31 events')
}
