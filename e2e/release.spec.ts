import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('campus has one title and no edition or statistics badges in HTML and both render paths', async ({
  page,
}) => {
  const home = await readFile('dist/index.html', 'utf8')
  expect(home.match(/<h1\b/g)).toHaveLength(1)
  expect(home.match(/data-deck-card=/g)).toHaveLength(31)
  const badge = /6\s+Departments|31\s+Events|Registrations are open/i
  expect(home.split('id="home"')[1].split('</section>')[0]).not.toMatch(badge)
  for (const mode of ['lite', 'full']) {
    await page.goto('/?qa=1&fx=' + mode, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
    const hero = page.locator('#home')
    await expect(hero).not.toContainText(badge)
    await expect(hero.locator('h1')).toHaveAccessibleName('NNRG TECH FEST 2027')
    await expect(hero.getByRole('link', { name: /Explore Events/ })).toHaveAttribute(
      'href',
      '/#departments',
    )
    await expect(hero.locator('article')).toHaveCount(0)
    await expect(page.locator('header img')).toHaveAttribute('src', /nnrg-logo/)
    if (mode === 'full') await expect(page.locator('header [data-glass-host]').first()).toBeVisible()
  }
})

test('short department lists expose every event and an interactive front card on tall viewports', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop tall-viewport cover-flow check')
  for (const [department, count, width, height] of [
    ['civil', 3, 1920, 1080],
    ['aiml', 6, 1366, 1160],
    ['hs', 2, 1080, 1400],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto(`/departments/${department}?fx=lite`)
    await page.evaluate(() => document.fonts.ready)
    const deck = page.locator('.event-deck')
    await expect(deck).toHaveAttribute('data-dealing', 'true')
    await expect(deck.locator('[data-deck-card]')).toHaveCount(count)
    const active = deck.locator('.ev-slide[data-ev-active="true"]')
    await expect(active.locator('.event-actions')).toBeInViewport()
    await active.getByRole('link', { name: 'Details', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    const lastEvent = deck.locator('[data-deck-card]').last()
    const lastId = await lastEvent.getAttribute('data-deck-card')
    await deck.locator('.ev-dot').last().click()
    const lastSlide = deck.locator(`.ev-slide[data-deck-card="${lastId}"]`)
    await expect(lastSlide).toHaveAttribute('data-ev-active', 'true')
    await expect(deck.locator('.ev-dot').last()).toHaveAttribute('aria-current', 'true')
    await lastSlide.evaluate((el) =>
      Promise.all(el.getAnimations().map((animation) => animation.finished.catch(() => undefined))),
    )
    await lastSlide.getByRole('link', { name: 'Details', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
  }
})

test('31 cards render a CSS cover-flow rail across resize and OS reduction', async ({ page }) => {
  await page.goto('/events?fx=lite')
  const list = page.locator('[data-deck-card]')
  await expect(list).toHaveCount(31)
  const deck = page.locator('.event-deck')
  await expect(deck).toHaveAttribute('data-dealing', 'true')
  await expect(page.locator('.deck-title')).toHaveText('All Events')
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  })
  // Only the front card is interactive; the rest fan out as inert slides at descending depths.
  const active = page.locator('.ev-slide[data-ev-active="true"]')
  await expect(active).toHaveCount(1)
  await expect(active).toContainText('Paper Presentation')
  await expect(page.locator('.ev-card[inert]')).toHaveCount(30)
  const layout = await list.evaluateAll((elements) =>
    elements.map((el) => {
      const slide = el as HTMLElement
      const style = getComputedStyle(slide)
      return {
        z: Number(style.zIndex),
        opacity: Number(style.opacity),
        depth: Number(slide.dataset.evDepth),
        height: slide.offsetHeight,
        width: slide.offsetWidth,
        yaw: new DOMMatrixReadOnly(style.transform).m13,
        inlineTransform: slide.style.transform,
        transition: style.transitionDuration,
        anim: style.animationName,
      }
    }),
  )
  const width = page.viewportSize()!.width
  expect(layout[0]).toMatchObject({ z: 20, opacity: 1, depth: 0, yaw: 0, inlineTransform: '' })
  expect(layout[0].width).toBeLessThanOrEqual(284)
  expect(layout[1]).toMatchObject({ z: 19, opacity: 0.9, depth: 1, inlineTransform: '' })
  expect(layout[1].yaw).toBeGreaterThan(0)
  expect(layout[30].yaw).toBeLessThan(0)
  expect(layout[2]).toMatchObject({ z: 18, opacity: width > 700 ? 0.66 : 0, depth: 2, inlineTransform: '' })
  expect(layout[3]).toMatchObject({ z: 17, opacity: width > 1023 ? 0.4 : 0, depth: 3, inlineTransform: '' })
  expect(layout[4]).toMatchObject({ z: 16, opacity: 0, depth: 4, inlineTransform: '' })
  expect(layout.slice(4, 28).every((card) => card.depth === 4 && card.z === 16)).toBe(true)
  expect([layout[28].depth, layout[29].depth, layout[30].depth]).toEqual([3, 2, 1])
  expect(
    layout.every(
      (card) =>
        card.inlineTransform === '' &&
        card.height === layout[0].height &&
        card.anim === 'none' &&
        card.transition.includes('0.56s'),
    ),
  ).toBe(true)
  // Advancing wraps the rail circularly while keeping DOM order and card boxes stable.
  await page.getByRole('button', { name: 'Next event' }).click()
  await expect(active).toContainText('Pro Champs')
  await expect(active).toHaveAttribute('data-deck-card', 'cse-pro-champs')
  await expect(list.first()).toHaveAttribute('data-ev-side', 'left')
  await expect(list.first()).toHaveAttribute('data-ev-depth', '1')
  await expect(list.last()).toHaveAttribute('data-ev-side', 'left')
  await expect(list.last()).toHaveAttribute('data-ev-depth', '2')
  // Resize keeps the rail stacked and overflow-free.
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect(deck).toHaveAttribute('data-stack', 'true')
  await expect(list).toHaveCount(31)
  await expect(active).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  // OS reduction removes transitions/animations but keeps the carousel usable.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(deck).not.toHaveAttribute('data-dealing', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  expect(
    await list.evaluateAll((els) =>
      els.every(
        (el) =>
          getComputedStyle(el)
            .transitionDuration.split(',')
            .every((value) => parseFloat(value) === 0) && getComputedStyle(el).animationName === 'none',
      ),
    ),
  ).toBe(true)
  await page.getByRole('button', { name: 'Next event' }).click()
  await expect(active).toContainText('App Expo')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(deck).toHaveAttribute('data-dealing', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
})

test('event slides settle with lightweight effects and respect explicit motion off', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 1 }))
  await page.goto('/#departments', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')

  const deck = page.locator('.event-deck')
  const active = deck.locator('[data-ev-active]')
  await expect(deck).toHaveAttribute('data-deck-ready', '')
  await expect(deck).toHaveAttribute('data-dealing', 'true')
  await expect(active).toHaveCSS('transition-duration', '0.56s, 0.56s, 0.56s, 0s')
  await deck.getByRole('button', { name: 'Next event' }).click()
  await expect(active).toHaveAttribute('data-deck-card', 'cse-pro-champs')

  await page.evaluate(() => {
    const key = 'nnrg.motion.v1'
    localStorage.setItem(key, 'off')
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'off' }))
  })
  await expect(deck).not.toHaveAttribute('data-dealing', 'true')
  await expect(active).toHaveCSS('transition-duration', '0s')
})

test('front poster is ready, drag advances without opening a link, and search restores from URL', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('nnrg.motion.v1', 'on'))
  await page.goto('/departments/aiml?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  const active = page.locator('.ev-slide[data-ev-active="true"]')
  await expect(active).toContainText('Speak Sphere')
  await expect
    .poll(() => active.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(800)
  const box = (await active.locator('img').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 50)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 115, box.y + 50, { steps: 6 })
  const stage = page.locator('.ev-stage')
  await expect(stage).toHaveAttribute('data-ev-dragging', '')
  expect(await stage.locator('.ev-rail').evaluate((rail) => parseFloat(getComputedStyle(rail).translate)))
    .toBeLessThan(-40)
  await page.mouse.up()
  await expect(stage).not.toHaveAttribute('data-ev-dragging', '')
  await expect(active).toContainText('Tech Titans')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox').fill('speak sphere')
  await expect(page.locator('[data-deck-card]')).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('searchbox')).toHaveValue('speak sphere')
  await expect(active).toContainText('Speak Sphere')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.locator('[data-deck-card]')).toHaveCount(31)
  await expect(page.getByRole('searchbox')).toHaveValue('')
})

test('Register jumps straight to Events and toggling motion preserves the active section and selection', async ({
  page,
  isMobile,
}) => {
  await page.goto('/?fx=lite')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
  await page.locator('header').getByRole('link', { name: 'Register', exact: true }).click()
  const section = page.locator('#departments')
  await expect(section.getByRole('heading', { name: 'Events', exact: true })).toBeInViewport()
  await expect(section.locator('article img').first()).toHaveJSProperty('naturalWidth', 800)
  await section.getByRole('radio', { name: /CSE \(AI/ }).click()
  await expect(section.locator('[data-deck-card]')).toHaveCount(6)
  const toggle = page.locator('header').getByRole(isMobile ? 'button' : 'switch', { name: /^Motion/ })
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(section.locator('[data-dealt]')).toHaveCount(0)
  await expect(section.getByRole('radio', { name: /CSE \(AI/ })).toHaveAttribute('aria-checked', 'true')
  await expect(section.locator('.event-controls')).toBeInViewport()
  await toggle.click()
  await expect(section.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
  await expect(section.locator('.event-controls')).toBeInViewport()
  await expect(section.locator('[data-deck-card]')).toHaveCount(6)
})

test('campus scrolling prepares all event rows before they enter view and keeps Team aligned', async ({
  page,
  isMobile,
}) => {
  await page.goto('/?fx=lite')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
  await page.evaluate(() => document.fonts.ready)
  const events = page.locator('#departments')
  await events.evaluate(el => {
    const top = el.getBoundingClientRect().top + scrollY
    scrollTo({ top: top - innerHeight * 1.5, behavior: 'instant' })
  })
  await expect(page.locator('main')).not.toHaveAttribute('data-campus-start', '')
  const cards = events.locator('article')
  await expect(cards).toHaveCount(31)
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
  await page.goto('/events?qa=1&fx=full', { waitUntil: 'domcontentloaded' })
  const tabs = page.getByRole('radiogroup', { name: 'Filter events by department' })
  // Cold SwiftShader startup can block the first accessible tree query on high-DPR phones.
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 45000 })
  await expect(tabs).toHaveAttribute('data-glass-host', '', { timeout: 45000 })
  await expect(page.locator('header [data-glass-ready]').first()).toBeVisible({ timeout: 45000 })
  await tabs.getByRole('radio', { name: /CSE \(AI/ }).click()
  await expect(page.locator('[data-deck-card]')).toHaveCount(6)
  await expect(page.locator('.event-search [data-glass-host]')).toBeVisible()
  // Lenses attach only while the active card's action row is inside the viewport.
  await page.locator('.ev-slide[data-ev-active="true"] .event-actions').scrollIntoViewIfNeeded()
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
  await expect(page.locator('[data-deck-card]')).toHaveCount(31)
})

test('navigation, Saved only, empty results, and returning to the same hash', async ({ page, isMobile }) => {
  await page.goto('/?fx=lite', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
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
  await expect(page.locator('.event-card')).toHaveCount(31)
  await page.locator('#team').scrollIntoViewIfNeeded()
  await nav.getByRole('link',{name:'Register',exact:true}).click()
  await expect(filters).toBeInViewport()
})
