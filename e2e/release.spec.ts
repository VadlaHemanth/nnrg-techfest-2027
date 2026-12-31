import { allowTestRenderer } from './glassProbe'
import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { revealAllEvents } from './event-deck'

test('campus has one title and no edition or statistics badges in HTML and both render paths', async ({
  page, browserName,
}) => {
  if (browserName === 'chromium') await allowTestRenderer(page)
  const home = await readFile('dist/index.html', 'utf8')
  expect(home.match(/<h1\b/g)).toHaveLength(1)
  expect(home.match(/data-deck-card=/g)).toHaveLength(6)
  const events = await readFile('dist/events/index.html', 'utf8')
  expect(events.match(/data-deck-card=/g)).toHaveLength(6)
  const badge = /6\s+Departments|31\s+Events|Registrations are open/i
  expect(home.split('id="home"')[1].split('</section>')[0]).not.toMatch(badge)
  for (const mode of ['lite', 'full']) {
    await page.goto('/?qa=1&fx=' + mode, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
    const hero = page.locator('#home')
    await expect(hero).not.toContainText(badge)
    await expect(hero.locator('h1')).toHaveAccessibleName('NNRG TECH FEST 2027')
    await expect(hero.getByRole('link', { name: /Explore Events/ })).toHaveAttribute(
      'href',
      '/#departments',
    )
    await expect(hero.locator('article')).toHaveCount(0)
    await expect(page.locator('header img')).toHaveAttribute('src', /nnrg-logo/)
    if (mode === 'full' && browserName === 'chromium') {
      // Cold SwiftShader compilation can outlast the standard DOM wait.
      await expect(page.locator('html')).toHaveAttribute('data-glass-mode', 'webgl', { timeout: 45000 })
      await expect(page.locator('header [data-glass-host]').first()).toBeVisible({ timeout: 45000 })
    } else {
      await expect(page.locator('html')).toHaveAttribute('data-glass', 'on')
    }
  }
})

test('short department lists finish dealing before the end of a tall viewport', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop grid with one or two rows')
  for (const [department, width, height] of [
    ['civil', 1920, 1080],
    ['aiml', 1366, 1160],
    ['hs', 1080, 1400],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto(`/departments/${department}?fx=lite`)
    await page.evaluate(() => document.fonts.ready)
    const cards = page.locator('[data-deck-card]')
    const last = cards.last()
    await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await expect.poll(() => last.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.95)
    await last.getByRole('link', { name: 'Details', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  }
})

test('31 cards deal smoothly on GPU compositor across rows, resize, and OS reduction', async ({
  page,
}) => {
  await page.goto('/events?fx=lite')
  const list = page.locator('[data-deck-card]')
  await revealAllEvents(page)
  await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
  await expect(page.locator('.deck-title')).toHaveText('All Events')
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  })
  const width = page.viewportSize()!.width
  const columns = width > 1060 ? 3 : width > 700 ? 2 : 1
  const targets = await list.evaluateAll((elements) =>
    elements.map((el) => {
      const card = el as HTMLElement
      return Math.round(card.offsetTop + card.offsetParent!.getBoundingClientRect().top + scrollY)
    }),
  )
  const groups = [...new Set(targets)]
  expect(groups).toHaveLength(Math.ceil(31 / columns))
  // Verify zero JS inline transform mutations during scroll across all rows
  for (const [row, y] of groups.entries()) {
    await page.evaluate((top) => scrollTo({ top: top - 110, behavior: 'instant' }), y)
    const last = list.nth(Math.min(31, (row + 1) * columns) - 1)
    await expect.poll(() => last.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.95)
    expect(await last.evaluate((el) => (el as HTMLElement).style.transform)).toBe('')
  }
  const heights = await list.evaluateAll((elements) =>
    elements.map((el) => el.getBoundingClientRect().height),
  )
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1)
  await page.evaluate(() => scrollTo(0, 0))
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.event-deck')).not.toHaveAttribute('data-dealing', 'true')
  expect(
    await list.evaluateAll((els) =>
      els.every((el) => getComputedStyle(el).animationName === 'none' && getComputedStyle(el).transform === 'none'),
    ),
  ).toBe(true)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
})

test('front poster is ready, dragging it stays put without opening a link, Next advances, and search restores from URL', async ({
  page,
}) => {
  await page.goto('/departments/aiml?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  const card = page.locator('article').first()
  await expect(card).toContainText('Speak Sphere')
  await expect
    .poll(() => card.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(800)
  const box = (await card.locator('img').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 50)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 115, box.y + 50, { steps: 6 })
  await page.mouse.up()
  await expect(card).toContainText('Speak Sphere')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Next event' }).click()
  await expect(card).toContainText('Tech Titans')
  await page.getByRole('searchbox').fill('speak sphere')
  await expect(page.locator('[data-deck-card]')).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('searchbox')).toHaveValue('speak sphere')
  await expect(card).toContainText('Speak Sphere')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.locator('[data-deck-card]')).toHaveCount(6)
  await expect(page.getByRole('searchbox')).toHaveValue('')
})

test('Register jumps straight to Events and toggling Liquid Glass or reduced motion preserves the active section and selection', async ({
  page,
  isMobile,
}) => {
  await page.goto('/?fx=full')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
  await page.locator('header').getByRole('link', { name: 'Register', exact: true }).click()
  const section = page.locator('#departments')
  await expect(section.getByRole('heading', { name: 'Events', exact: true })).toBeInViewport()
  await expect(section.locator('article img').first()).toHaveJSProperty('naturalWidth', 800)
  await section.getByRole('radio', { name: /CSE \(AI/ }).click()
  await expect(section.locator('[data-deck-card]')).toHaveCount(6)
  const toggle = page.locator('header').getByRole(isMobile ? 'button' : 'switch', { name: /Glass/i })
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'off')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
  await expect(section.getByRole('radio', { name: /CSE \(AI/ })).toHaveAttribute('aria-checked', 'true')
  await expect(section.locator('.event-controls')).toBeInViewport()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(section.locator('[data-dealt]')).toHaveCount(0)
  await expect(section.locator('.event-controls')).toBeInViewport()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(section.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
  await expect(section.locator('[data-deck-card]')).toHaveCount(6)
})

test('campus scrolling prepares the first event rows before they enter view and keeps Team aligned', async ({
  page,
  isMobile,
}) => {
  await page.goto('/?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
  await page.evaluate(() => document.fonts.ready)
  const events = page.locator('#departments')
  await events.evaluate(el => {
    const top = el.getBoundingClientRect().top + scrollY
    scrollTo({ top: top - innerHeight * 1.5, behavior: 'instant' })
  })
  await expect(page.locator('main')).not.toHaveAttribute('data-campus-start', '')
  const cards = events.locator('article')
  await expect(cards).toHaveCount(6)
  const initial = await cards.first().evaluate(el => el.offsetHeight)
  await cards.last().scrollIntoViewIfNeeded()
  await expect.poll(() => cards.last().evaluate(el => el.offsetHeight)).toBe(initial)
  const header = page.locator('header')
  if (isMobile) await header.getByRole('button', { name: 'Open navigation menu' }).click()
  await header.getByRole('link', { name: 'Team', exact: true }).click()
  await expect.poll(() => page.evaluate(() => {
    const team = document.querySelector('#team')!.getBoundingClientRect()
    const nav = document.querySelector('header')!.getBoundingClientRect()
    return Math.abs(team.top - nav.bottom)
  })).toBeLessThan(3)
})

test('cold Team link stays below the header after the event grid hydrates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?fx=lite#team')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(() => page.evaluate(() => {
    const team = document.querySelector('#team')!.getBoundingClientRect()
    const nav = document.querySelector('header')!.getBoundingClientRect()
    return Math.abs(team.top - nav.bottom)
  })).toBeLessThan(3)
})

test('enhanced controls, context loss and search keep the same department and actions', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'SwiftShader WebGL2 context check')
  test.setTimeout(150000)
  await allowTestRenderer(page)
  await page.goto('/events?qa=1&fx=full', { waitUntil: 'domcontentloaded' })
  const tabs = page.getByRole('radiogroup', { name: 'Filter events by department' })
  // Cold SwiftShader startup can block the first accessible tree query on high-DPR phones.
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
  await expect(tabs).toHaveAttribute('data-glass-host', '', { timeout: 45000 })
  await expect(page.locator('header [data-glass-ready]').first()).toBeVisible({ timeout: 45000 })
  await tabs.getByRole('radio', { name: /CSE \(AI/ }).click()
  await expect(page.locator('[data-deck-card]')).toHaveCount(6)
  await expect(page.locator('.event-search [data-glass-host]')).toBeVisible()
  const actions = page.locator('.event-actions [data-glass-ready]')
  await expect(actions).toHaveCount(2, { timeout: 45000 })
  await expect(page.locator('.event-actions canvas')).toHaveCount(2)
  await page.getByRole('searchbox').fill('Speak')
  await expect(page.locator('[data-deck-card]')).toHaveCount(1)
  await page.evaluate(() =>
    document
      .querySelector('header canvas')!
      .dispatchEvent(new Event('webglcontextlost', { cancelable: true })),
  )
  await expect(page.locator('header [data-glass-host]')).toHaveCount(0)
  await expect(page.getByRole('searchbox')).toHaveValue('Speak')
  await expect(page.locator('.event-card')).toContainText('Speak Sphere')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.locator('[data-deck-card]')).toHaveCount(6)
})

test('navigation, Saved only, empty results, and returning to the same hash', async ({ page, isMobile }) => {
  await page.goto('/?fx=lite')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
  const nav = page.locator('header')
  if (isMobile) await nav.getByRole('button', { name: 'Open navigation menu' }).click()
  await expect(nav.getByRole('link', {name: 'All Events', exact: true})).toHaveCount(0)
  await nav.getByRole('link', {name: 'Events', exact: true}).click()
  const filters = page.locator('.event-controls')
  await expect(filters).toBeInViewport()
  await page.getByRole('button', { name: /^Saved \(\d+\)$/ }).click()
  await expect(page.getByRole('heading',{name:'No matching events'})).toBeVisible()
  await page.getByRole('button', {name:'Clear filters'}).click()
  await page.locator('.event-card').first().getByRole('button',{name:/Save Paper Presentation/}).click()
  await page.getByRole('button', { name: /^Saved \(\d+\)$/ }).click()
  await expect(page.locator('.event-card')).toHaveCount(1)
  await expect(page.locator('.event-card')).toContainText('Paper Presentation')
  await page.locator('#team').scrollIntoViewIfNeeded()
  await nav.getByRole('link',{name:'Register',exact:true}).click()
  await expect(filters).toBeInViewport()
  await expect(page.locator('.event-card')).toHaveCount(6)
  await page.locator('#team').scrollIntoViewIfNeeded()
  await nav.getByRole('link',{name:'Register',exact:true}).click()
  await expect(filters).toBeInViewport()
})

test('all static routes share the production card, page title and complete NNRG artwork', async () => {
  const { readdir } = await import('node:fs/promises')
  const { default: sharp } = await import('sharp')
  const paths = (await readdir('dist', { recursive: true })).filter(path => path.endsWith('index.html'))
  expect(paths).toHaveLength(41)
  const card = 'https://nnrgtechfest.pages.dev/media/nnrg-tech-fest-2027.jpg'
  const photo = await sharp('dist/media/nnrg-tech-fest-2027.jpg').metadata()
  expect([photo.width, photo.height, photo.format]).toEqual([1200, 630, 'jpeg'])
  for (const size of [16, 32, 64, 192, 180]) {
    const name = size === 180 ? 'apple-touch-icon' : 'favicon'
    const icon = await sharp(`dist/media/${name}-nnrg-${size}.png`).metadata()
    expect([icon.width, icon.height]).toEqual([size, size])
  }
  for (const path of paths) {
    const html = await readFile('dist/' + path, 'utf8')
    const title = html.match(/<title>(.+?)<\/title>/)?.[1]
    expect(title).toBeTruthy()
    for (const [key, attr] of [['og', 'property'], ['twitter', 'name']]) {
      expect(html).toContain(`<meta ${attr}="${key}:image" content="${card}"`)
      expect(html).toContain(`<meta ${attr}="${key}:image:alt" content="NNRG Tech Fest 2027`)
      expect(html).toContain(`<meta ${attr}="${key}:title" content="${title}"`)
    }
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
    expect(html.match(/rel="icon"[^>]+favicon-nnrg-/g)).toHaveLength(4)
    expect(html).toContain('apple-touch-icon-nnrg-180.png')
    expect(html).not.toMatch(/favicon-(circle|dark|light)|nnrg-logo-dark|data-palette/)
  }
})
