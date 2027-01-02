import { expect, test } from '@playwright/test'

test('About and Team load on approach and keep usable content during real waits', async ({ page }) => {
  let releasePhoto!: () => void
  let releaseTeam!: () => void
  const photo = new Promise<void>(resolve => { releasePhoto = resolve })
  const team = new Promise<void>(resolve => { releaseTeam = resolve })
  const requests: string[] = []
  await page.route(/\/media\/about-.*|\/assets\/team-.*\.js$/, async route => {
    const isPhoto = route.request().resourceType() === 'image'
    requests.push(isPhoto ? 'photo' : 'team')
    await (isPhoto ? photo : team)
    await route.continue()
  })
  await page.goto('/?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('[data-hero-base] img')).toHaveAttribute('fetchpriority', 'high')
  expect(requests).toEqual([])
  const about = page.locator('#about')
  await about.evaluate(el => el.scrollIntoView())
  await expect.poll(() => requests).toContain('photo')
  await expect(about.locator('picture.wait-skeleton')).toBeVisible()
  await expect(about.getByRole('heading', { level: 2 })).toBeVisible()
  const reserved = await about.locator('picture').boundingBox()
  releasePhoto()
  await expect(about.locator('picture')).toHaveAttribute('data-photo-state', 'ready')
  await expect(about.locator('picture.wait-skeleton')).toHaveCount(0)
  expect(await about.locator('picture').boundingBox()).toEqual(reserved)

  const directory = page.locator('#team')
  await directory.evaluate(el => el.scrollIntoView())
  await expect.poll(() => requests).toContain('team')
  await expect(directory.getByText('Sri Nalla Narasimha Reddy')).toBeVisible()
  await directory.getByRole('radio', { name: 'DS' }).click()
  await expect(directory.locator('[aria-busy=true] .wait-skeleton').first()).toBeVisible()
  await directory.getByRole('radio', { name: 'AI&ML' }).click()
  releaseTeam()
  await expect(directory.getByText('Mr. Gattu Abhinay')).toBeVisible()
  await expect(directory.locator('.wait-skeleton')).toHaveCount(0)
  await expect(directory.getByRole('radio', { name: 'AI&ML' })).toBeChecked()
  expect(requests).toEqual(['photo', 'team'])
})

test('Logo Red and the full light logo are the defaults in both themes', async ({ page }) => {
  await page.goto('/#departments')
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') {
      await page.evaluate(() => localStorage.setItem('nnrg.theme.v1', 'light'))
      await page.reload()
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(page.locator('header img')).toHaveAttribute('src', '/media/nnrg-logo-192.webp')
    await expect(page.locator('footer img').last()).toHaveAttribute('src', '/media/nnrg-logo-192.webp')
    await expect(page.locator('link[rel=icon]').first()).toHaveAttribute('href', '/media/favicon-nnrg-16.png?v=fest27')
    await expect(page.locator('#departments .tab-indicator')).toHaveCSS(
      // The selected option is the kit's neutral pill, never a brand-red fill.
      'background-color', theme === 'light' ? 'rgba(255, 255, 255, 0.86)' : 'rgba(255, 255, 255, 0.2)',
    )
    await expect(page.locator('header .btn-cherry')).toHaveCSS('background-color', 'rgb(222, 3, 1)')
    const front = page.locator('.event-poster img').first()
    await expect(front).toHaveJSProperty('naturalWidth', 800)
    await expect(front).toHaveCSS('opacity', '1')
  }
  await page.goto('/departments/ece')
  await expect(page.locator('header .btn-cherry')).toHaveCSS('background-color', 'rgb(222, 3, 1)')
})
