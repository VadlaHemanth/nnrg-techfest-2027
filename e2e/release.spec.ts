import { allowTestRenderer } from './glassProbe'
import { test, expect } from './fixtures'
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
    await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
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

test('short department lists expose details through the last card on tall screens', async ({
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
    await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await expect.poll(() => last.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.95)
    await last.getByRole('link', { name: 'Details', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  }
})

test('all 31 cards stay accessible on scroll, resize and OS motion changes', async ({
  page,
}) => {
  await page.goto('/events?fx=lite')
  const list = page.locator('[data-deck-card]')
  await revealAllEvents(page)
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await expect(page.locator('.deck-title')).toHaveText('All Events')
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  })
  const ids = await list.evaluateAll(items => items.map(el => el.getAttribute('data-deck-card')))
  expect(new Set(ids).size).toBe(31)
  for (const index of [0, 5, 12, 18, 24, 30]) {
    const card = list.nth(index)
    const action = card.getByRole('link', { name: 'Details', exact: true })
    await action.scrollIntoViewIfNeeded()
    await expect(action).toBeInViewport()
    await expect(card).toHaveCSS('opacity', '1')
    expect(await card.evaluate(el => (el as HTMLElement).style.transform)).toBe('')
  }
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  expect(await list.evaluateAll(items => items.every(el => {
    const style = getComputedStyle(el.querySelector('.event-card')!)
    return style.animationName === 'none' && style.transform === 'none' &&
      el.getBoundingClientRect().right <= innerWidth + 1
  }))).toBe(true)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
  expect(await list.evaluateAll(items => items.map(el => el.getAttribute('data-deck-card')))).toEqual(ids)
})

test('front poster is ready, dragging it stays put without opening a link, the next event is directly available, and search restores from URL', async ({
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
  await expect(page.locator('article').nth(1)).toContainText('Tech Titans')
  await expect(page.getByRole('button', { name: 'Next event' })).toHaveCount(0)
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
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await page.locator('header').getByRole('link', { name: 'Register', exact: true }).click()
  const section = page.locator('#departments')
  await expect(section.getByRole('heading', { name: 'Events', exact: true })).toBeInViewport()
  // Register glides to Events. Let it arrive before the controls below are used.
  for (let quiet = 0, last = -1; quiet < 3;) {
    await page.waitForTimeout(250)
    const now = await page.evaluate(() => scrollY)
    quiet = now === last ? quiet + 1 : 0
    last = now
  }
  await expect(section.locator('article img').first()).toHaveJSProperty('naturalWidth', 800)
  await section.getByRole('radio', { name: /CSE \(AI/ }).click()
  await expect(section.locator('[data-deck-card]')).toHaveCount(6)
  const toggle = page.locator('header').getByRole(isMobile ? 'button' : 'switch', { name: /^Liquid Glass/ })
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'off')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
  await expect(section.getByRole('radio', { name: /CSE \(AI/ })).toHaveAttribute('aria-checked', 'true')
  await expect(section.locator('.event-controls')).toBeInViewport()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(section.locator('.event-card').first()).toHaveCSS('animation-name', 'none')
  await expect(section.locator('.event-controls')).toBeInViewport()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(section.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await expect(section.locator('[data-deck-card]')).toHaveCount(6)
})

test('campus scrolling prepares the first event rows before they enter view and keeps Team aligned', async ({
  page,
  isMobile,
}) => {
  await page.goto('/?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await page.evaluate(() => document.fonts.ready)
  const events = page.locator('#departments')
  await events.evaluate(el => {
    const top = el.getBoundingClientRect().top + scrollY
    scrollTo({ top: top - innerHeight * 1.5, behavior: 'instant' })
  })
  await expect(page.locator('main')).not.toHaveAttribute('data-campus-start', '')
  const cards = events.locator('article')
  await expect(cards).toHaveCount(6)
  const initial = await cards.last().evaluate(el => el.offsetHeight)
  expect(initial).toBeGreaterThan(0)
  await cards.last().scrollIntoViewIfNeeded()
  await expect.poll(() => cards.last().evaluate(el => el.offsetHeight)).toBe(initial)
  const header = page.locator('header')
  if (isMobile) await header.getByRole('button', { name: 'Open navigation menu' }).click()
  await header.getByRole('link', { name: 'Team', exact: true }).click()
  await expect(header.locator('nav [aria-current=page]')).toHaveText('Team')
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
  // Every ticket on screen has real lenses on both actions, not one pair.
  await expect.poll(() => page.evaluate(() => {
    document.querySelector('.event-actions')?.scrollIntoView({ block: 'center', behavior: 'instant' })
    const shown = [...document.querySelectorAll('.event-actions')]
      .filter((row) => { const box = row.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight })
    return shown.length > 0 && shown.every((row) => row.querySelectorAll('[data-glass-ready]').length === 2)
  }), { timeout: 45000 }).toBe(true)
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
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  const nav = page.locator('header')
  if (isMobile) await nav.getByRole('button', { name: 'Open navigation menu' }).click()
  await expect(nav.getByRole('link', {name: 'All Events', exact: true})).toHaveCount(0)
  await nav.getByRole('link', {name: 'Events', exact: true}).click()
  const filters = page.locator('.event-controls')
  await expect(filters).toBeInViewport()
  await page.getByRole('button', { name: /^Saved \d+$/ }).click()
  await expect(page.getByRole('heading',{name:'No matching events'})).toBeVisible()
  await page.getByRole('button', {name:'Clear filters'}).click()
  await page.locator('.event-card').first().getByRole('button',{name:/Save Paper Presentation/}).click()
  await page.getByRole('button', { name: /^Saved \d+$/ }).click()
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

test('all public routes share the production card, page title and complete NNRG artwork', async () => {
  const { readdir } = await import('node:fs/promises')
  const { default: sharp } = await import('sharp')
  const files = await readdir('dist', { recursive: true })
  const paths = files.filter(path => path.endsWith('index.html'))
  // 40 pages plus a top-level 404.html that Pages serves with a real 404.
  expect(paths).toHaveLength(40)
  expect(files).toContain('404.html')
  expect(files.filter(path => path.startsWith('register'))).toEqual([])
  paths.push('404.html')
  const card = 'https://nnrgtechfest.pages.dev/media/nnrg-tech-fest-2027-hero.jpg'
  const photo = await sharp('dist/media/nnrg-tech-fest-2027-hero.jpg').metadata()
  expect([photo.width, photo.height, photo.format]).toEqual([1920, 1080, 'jpeg'])
  for (const size of [16, 32, 64, 192, 180, 512]) {
    const name = size === 180 ? 'apple-touch-icon' : 'favicon'
    const icon = await sharp(`dist/media/${name}-nnrg-${size}.png`).metadata()
    expect([icon.width, icon.height]).toEqual([size, size])
  }
  for (const path of paths) {
    const html = await readFile('dist/' + path, 'utf8')
    const title = html.match(/<title>(.+?)<\/title>/)?.[1]
    expect(title).toBeTruthy()
    if (path === 'saved/index.html' || path === '404.html') {
      expect(html).toContain('name="robots" content="noindex"')
      expect(html).not.toMatch(/rel="canonical"|property="og:|name="twitter:|application\/ld\+json/)
      continue
    }
    expect(html).toContain('property="og:image:width" content="1920"')
    expect(html).toContain('property="og:image:height" content="1080"')
    for (const [key, attr] of [['og', 'property'], ['twitter', 'name']]) {
      expect(html).toContain(`<meta ${attr}="${key}:image" content="${card}"`)
      expect(html).toContain(`<meta ${attr}="${key}:image:alt" content="NNRG Tech Fest 2027`)
      expect(html).toContain(`<meta ${attr}="${key}:title" content="${title}"`)
    }
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
    expect(html.match(/rel="icon"[^>]+favicon-nnrg-/g)).toHaveLength(5)
    expect(html).toContain('apple-touch-icon-nnrg-180.png')
    expect(html).not.toMatch(/favicon-(circle|dark|light)|nnrg-logo-dark|data-palette/)
  }
})
