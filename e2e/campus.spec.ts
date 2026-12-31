import { expect, test, type Page } from '@playwright/test'

const open = async (page: Page) => {
  await page.goto('/?fx=lite&qa=1')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
}

test('Explore follows the remaining camera, then hands off to the event heading', async ({
  page,
  isMobile,
}) => {
  await open(page)
  await page.evaluate(() => {
    const samples: number[][] = []
    Object.assign(window, { samples })
    function sample() {
      samples.push([scrollY, (window as Window & { __nnrgProgress?: number }).__nnrgProgress ?? 0])
      if (!location.hash && samples.length < 2400) requestAnimationFrame(sample)
    }
    sample()
  })
  const explore = page.getByRole('link', { name: 'Explore Events' })
  await (isMobile ? explore.tap() : explore.click())
  await expect(page).toHaveURL(/#departments$/, { timeout: 18000 })
  await expect(page.locator('#events-heading')).toBeInViewport()
  await expect(page.locator('#events-heading')).toBeFocused()
  const samples = await page.evaluate(() => (window as Window & { samples?: number[][] }).samples!)
  for (const fraction of [0.26, 0.42, 0.61, 0.81, 0.91, 0.99]) {
    expect(samples.some(([, p]) => Math.abs(p - fraction) < 0.035)).toBe(true)
  }
  const steps = samples.slice(1).map(([y], i) => y - samples[i][0])
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1)
  expect(Math.max(...steps)).toBeLessThan(page.viewportSize()!.height / 4)
})

test('wheel, keyboard, touch and navigation can interrupt Explore', async ({ page, isMobile }) => {
  const explore = page.getByRole('link', { name: 'Explore Events' })
  for (const method of isMobile ? ['touch', 'motion'] : ['wheel', 'keyboard', 'navigation']) {
    await open(page)
    await explore.click()
    await page.waitForFunction(() => scrollY > 80)
    if (method === 'navigation') {
      await page.locator('header').getByRole('link', { name: 'Register', exact: true }).click()
      await expect(page.locator('#events-heading')).toBeInViewport()
    } else if (method === 'motion') {
      await page
        .locator('header')
        .getByRole('button', { name: /Motion On/ })
        .tap()
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
    } else if (method === 'touch') await page.touchscreen.tap(50, 260)
    else if (method === 'wheel') await page.mouse.wheel(0, -50)
    else await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
    const y = await page.evaluate(() => scrollY)
    await page.waitForTimeout(320)
    expect(await page.evaluate(() => scrollY)).toBe(y)
  }
})

test('static devices skip camera, glass, gate and entrance requests, with working Explore and About', async ({
  page,
  isMobile,
}) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 1 }))
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(page.locator('#home + #departments')).toHaveCount(1)
  await expect
    .poll(() =>
      page
        .locator('#departments')
        .evaluate((e) => Math.round(e.getBoundingClientRect().top - innerHeight)),
    )
    .toBe(0)
  await page.getByRole('link', { name: 'Explore Events' }).click()
  await expect(page.locator('#events-heading')).toBeInViewport({ timeout: 2500 })
  const photo = page.locator('#about img')
  await photo.scrollIntoViewIfNeeded()
  await photo.evaluate((img: HTMLImageElement) => img.decode())
  expect(await photo.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain(
    isMobile ? 'about-m' : 'about-d',
  )
  expect(
    requests.filter((u) =>
      /vendor-gsap|cameraRuntime|glass-layer|glass-button|MotionDeck|portico-|gate-(d|m)-|sky-(d|m)-|trees-(d|m)-|campus-(d|m)-fg-/.test(
        u,
      ),
    ),
  ).toEqual([])
  await expect(page.locator('#team [aria-pressed]')).toHaveCount(0)
  await page.goto('/#team', { waitUntil: 'networkidle' })
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await expect(page.locator('[data-dealt]')).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const team = document.getElementById('team')!.getBoundingClientRect()
        const header = document.querySelector('header')!.getBoundingClientRect()
        return Math.abs(team.top - header.bottom)
      }),
    )
    .toBeLessThan(3)
})

test('search preserves sequential input without a pointer ring and indicates keyboard focus', async ({
  page,
  isMobile,
}) => {
  await page.goto('/events?fx=lite')
  const input = page.getByRole('searchbox')
  await (isMobile ? input.tap() : input.click())
  await page.keyboard.type('Speak Sphere', { delay: 40 })
  await expect(input).toHaveValue('Speak Sphere')
  await expect(page.locator('article')).toHaveCount(1)
  await expect(input).toHaveCSS('outline-style', 'none')
  const indicator = () =>
    input.evaluate((e) => getComputedStyle(e.closest('.event-search')!, '::after').boxShadow)
  expect(await indicator()).toBe('none')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(input).toBeFocused()
  expect(await indicator()).toContain('inset')
  await expect(
    page.locator(
      'header a[href="/#departments"] svg.lucide-arrow-up-right, .event-actions a svg.lucide-arrow-up-right',
    ),
  ).toHaveCount(0)
})

test('Team tabs stay manual, replay Magnetic Landing, and drop old rotation controls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop manual persistence and replay sequence')
  await open(page)
  const team = page.locator('#team')
  const tablist = team.getByRole('tablist', { name: 'Team departments' })
  const tabs = tablist.getByRole('tab')
  const selected = team.locator('[role=tab][aria-selected=true]')
  await expect(tabs).toHaveCount(7)
  await expect(tabs).toHaveText(['Leadership', 'DS', 'AI&ML', 'ECE', 'Civil', 'H&S', 'CSE'])
  await expect(selected).toHaveText('Leadership')
  await expect(
    team.getByRole('button', { name: /Pause|Resume|Previous|Next/ }),
  ).toHaveCount(0)
  await expect(team.locator('.nnrg-team-controls, .nnrg-team-btn')).toHaveCount(0)
  await page.waitForTimeout(4800)
  await expect(selected).toHaveText('Leadership')

  await team.evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))
  await expect(team).toHaveAttribute('data-team-reveal', /playing|done/, { timeout: 5000 })
  await page.waitForTimeout(4900)
  await expect(selected).toHaveText('Leadership')
  await expect(team).toHaveAttribute('data-team-reveal', 'done')

  const civil = tablist.getByRole('tab', { name: 'Civil' })
  await civil.click()
  await expect(selected).toHaveText('Civil')
  await expect(team).toHaveAttribute('data-team-play', 'manual')
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-civil')
  await expect(team.locator('#team-panel')).toContainText('Civil Department')
  await expect(team.locator('.nnrg-glass-panel')).toHaveCount(2)
  await expect(team.locator('[data-team-layout="magnetic-grid"]')).toHaveCount(1)
  const cardAnim = await team.locator('[data-team-card]').first().evaluate((el) => {
    const cs = getComputedStyle(el)
    return { name: cs.animationName, duration: cs.animationDuration, delay: cs.animationDelay }
  })
  expect(cardAnim).toEqual({ name: 'nnrg-team-card-magnetic', duration: '0.65s', delay: '0s' })
  await page.waitForTimeout(4800)
  await expect(selected).toHaveText('Civil')

  // Activating the already-selected tab remounts the cards and restarts the landing.
  await team
    .locator('[data-team-card]')
    .first()
    .evaluate((el) => {
      ;(window as Window & { __teamCardBefore?: Element }).__teamCardBefore = el
    })
  await civil.click()
  await expect
    .poll(() =>
      page.evaluate(
        () => !(window as Window & { __teamCardBefore?: Element }).__teamCardBefore?.isConnected,
      ),
    )
    .toBe(true)
  const replay = await team
    .locator('[data-team-card]')
    .first()
    .evaluate((el) =>
      el.getAnimations().some((anim) => {
        const named = anim as Animation & { animationName?: string }
        return (
          named.animationName === 'nnrg-team-card-magnetic' &&
          anim.playState === 'running' &&
          Number(anim.currentTime ?? 0) < 650
        )
      }),
    )
  expect(replay).toBe(true)

  // Rapid switching keeps the latest selection, single grid, and cleanup of old cards.
  const ds = tablist.getByRole('tab', { name: 'DS' })
  const cse = tablist.getByRole('tab', { name: 'CSE' })
  await ds.click()
  await cse.click()
  await expect(selected).toHaveText('CSE')
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-cse')
  await expect(team.locator('#team-panel')).toContainText('CSE Department')
  await expect(team.locator('.nnrg-glass-panel')).toHaveCount(2)
  await expect(team.locator('[data-team-layout="magnetic-grid"]')).toHaveCount(1)
  await page.waitForTimeout(600)
  await expect(selected).toHaveText('CSE')
})

test('Team department tabs keep keyboard focus, selection, and activation separate', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop keyboard tablist check')
  await open(page)
  const team = page.locator('#team')
  const tablist = team.getByRole('tablist', { name: 'Team departments' })
  const leadership = tablist.getByRole('tab', { name: 'Leadership' })
  const ds = tablist.getByRole('tab', { name: 'DS' })
  const aiml = tablist.getByRole('tab', { name: 'AI&ML' })
  await team.evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))

  await leadership.focus()
  await expect(leadership).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(ds).toBeFocused()
  expect(await ds.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
  await expect(leadership).toHaveAttribute('aria-selected', 'true')
  await expect(ds).toHaveAttribute('aria-selected', 'false')
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-leadership')

  await page.keyboard.press('ArrowRight')
  await expect(aiml).toBeFocused()
  await expect(leadership).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(aiml).toHaveAttribute('aria-selected', 'true')
  await expect(aiml).toBeFocused()
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-aiml')
  await expect(team).toHaveAttribute('data-team-play', 'manual')

  await page.keyboard.press('ArrowLeft')
  await expect(ds).toBeFocused()
  await expect(aiml).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Space')
  await expect(ds).toHaveAttribute('aria-selected', 'true')
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-ds')

  await page.keyboard.press('End')
  await expect(tablist.getByRole('tab', { name: 'CSE' })).toBeFocused()
  await expect(ds).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Home')
  await expect(leadership).toBeFocused()
  await expect(leadership).toHaveAttribute('aria-selected', 'false')
  await expect(ds).toHaveAttribute('aria-selected', 'true')
})

test('manual Team selection interrupts the initial reveal immediately', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop curtain interrupt check')
  await open(page)
  const team = page.locator('#team')
  await team.evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))
  await expect(team).toHaveAttribute('data-team-reveal', 'playing', { timeout: 6000 })
  await expect(team).toHaveAttribute('data-team-play', 'initial')
  await team.getByRole('tab', { name: 'DS' }).click()
  await expect(team).toHaveAttribute('data-team-reveal', 'done')
  await expect(team).toHaveAttribute('data-team-play', 'manual')
  await expect(team.locator('[data-team-stage]')).toHaveCount(0)
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-ds')
  const timing = await team
    .locator('[data-team-card]')
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el)
      return { name: cs.animationName, delay: cs.animationDelay }
    })
  expect(timing).toEqual({ name: 'nnrg-team-card-magnetic', delay: '0s' })
})

test('reduced motion switches Team panels with a brief fade and no card travel', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop reduced motion check')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?fx=lite&qa=1', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  const team = page.locator('#team')
  await team.evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))
  await expect(team).toHaveAttribute('data-team-cards', 'fade')
  await expect(team).toHaveAttribute('data-team-reveal', 'done')
  await expect(team.locator('[data-team-stage]')).toHaveCount(0)
  const initial = await team
    .locator('[data-team-card]')
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el)
      return {
        name: cs.animationName,
        duration: cs.animationDuration,
        transform: cs.transform,
        glow: getComputedStyle(el, '::after').opacity,
      }
    })
  expect(initial).toEqual({
    name: 'nnrg-team-card-fade',
    duration: '0.18s',
    transform: 'none',
    glow: '0',
  })

  await page.evaluate(() => {
    const panel = document.querySelector('#team-panel')!
    ;(window as Window & { __teamFades?: number }).__teamFades = 0
    panel.addEventListener('animationstart', (event) => {
      if ((event as AnimationEvent).animationName === 'nnrg-team-card-fade') {
        ;(window as Window & { __teamFades?: number }).__teamFades! += 1
      }
    })
  })
  const fades = () =>
    page.evaluate(() => (window as Window & { __teamFades?: number }).__teamFades ?? 0)
  const tablist = team.getByRole('tablist', { name: 'Team departments' })
  const selected = team.locator('[role=tab][aria-selected=true]')
  const ds = tablist.getByRole('tab', { name: 'DS' })

  // Let the initial reveal fade finish so its animationstart events are not counted.
  await page.waitForTimeout(300)
  const baseline = await fades()
  await ds.click()
  await expect(selected).toHaveText('DS')
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-ds')
  await expect(team.locator('[data-team-layout="magnetic-grid"]')).toHaveCount(1)
  await expect(team.locator('.nnrg-glass-panel')).toHaveCount(2)
  await expect.poll(fades).toBe(baseline + 5)
  await expect
    .poll(async () =>
      team.locator('[data-team-card]').evaluateAll((els) =>
        els.every((el) =>
          el.getAnimations().every((anim) => anim.playState === 'finished'),
        ),
      ),
    )
    .toBe(true)
  const afterSwitch = await team.locator('[data-team-card]').evaluateAll((els) =>
    els.map((el) => {
      const cs = getComputedStyle(el)
      return {
        name: cs.animationName,
        transform: cs.transform,
        opacity: cs.opacity,
        glow: getComputedStyle(el, '::after').opacity,
      }
    }),
  )
  expect(afterSwitch.every((card) => card.name === 'nnrg-team-card-fade')).toBe(true)
  expect(afterSwitch.every((card) => card.transform === 'none' && card.opacity === '1')).toBe(true)
  expect(afterSwitch.every((card) => card.glow === '0')).toBe(true)

  // Re-activating the selected tab replays the fade on freshly mounted cards.
  await ds.click()
  await expect.poll(fades).toBe(baseline + 10)
  await expect(selected).toHaveText('DS')
  await expect(team.locator('.nnrg-glass-panel')).toHaveCount(2)
})

test('all departments deal cards via GPU scroll timeline with zero JS scroll mutations', async ({
  page,
  isMobile,
}) => {
  await page.goto('/events?fx=lite')
  const group = page.getByRole('radiogroup', { name: /Filter events/ })
  const cards = page.locator('[data-deck-card]')
  for (const [i, count] of [31, 6, 6, 8, 6, 3, 2].entries()) {
    const option = group.getByRole('radio').nth(i)
    await (isMobile ? option.tap() : option.click())
    await expect(option).toHaveAttribute('aria-checked', 'true')
    await expect(cards).toHaveCount(count)
    await expect(page.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
    await expect(page.locator('.event-deck')).toHaveAttribute('data-dealing', 'true')
    const dealCheck = await cards.evaluateAll((els) => {
      const z0 = Number(getComputedStyle(els[0]).zIndex)
      const z1 = Number(getComputedStyle(els[1]).zIndex)
      const anim = getComputedStyle(els[1]).animationName
      return { zDescending: z0 > z1, anim, supportsView: CSS.supports('animation-timeline: view()') }
    })
    expect(dealCheck.zDescending).toBe(true)
    if (dealCheck.supportsView) expect(dealCheck.anim).toBe('deck-deal-in')
    await page.evaluate(() =>
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    )
    await expect
      .poll(() => cards.last().evaluate((el) => Number(getComputedStyle(el).opacity)))
      .toBeGreaterThan(0.95)
    const heights = await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1)
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await expect(page.locator('.event-deck')).toHaveAttribute('data-stack', 'true')
  }
})

test('logo loader waits for delayed photo, does not dismiss on tap, replays on warm refresh, and falls back on error', async ({
  page,
}) => {
  let release: () => void = () => {}
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(/campus-[md]-\d+\.avif/, async (route) => {
    await hold
    await route.continue()
  })
  await page.goto('/?fx=lite', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#campus-loader')).toBeVisible()
  await expect(page.locator('#root')).toHaveAttribute('inert', '')
  await page.mouse.click(120, 120)
  await expect(page.locator('html')).toHaveAttribute('data-campus-loading', '')
  release()
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('#root')).not.toHaveAttribute('inert', '')
  await page.addInitScript(() => {
    new MutationObserver((records) => {
      if (records.some((record) => record.attributeName === 'data-campus-loading')) {
        document.documentElement.dataset.replayed = 'true'
      }
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-campus-loading'] })
  })
  await page.reload()
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('html')).toHaveAttribute('data-replayed', 'true')
  // BFCache pageshow(persisted) must not replay the loader
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await page.unrouteAll()
  await page.route(/campus-[md]-\d+\.(avif|webp)/, (route) => route.abort())
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.getByRole('link', { name: 'Explore Events' })).toBeVisible()
})

test('events search keeps genuine glass without white box or overlap across Motion toggles', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebGL2 glass verification runs in Chromium')
  await page.addInitScript(() => {
    localStorage.setItem('nnrg.theme.v1', 'light')
    localStorage.setItem('nnrg.motion.v1', 'on')
  })
  await page.goto('/events?fx=full')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 30000 })
  const check = async (expectGlass: boolean) => {
    const info = await page.evaluate(() => {
      const s = document.querySelector('.event-search')!
      const host = s.querySelector('.event-input')!
      const h2 = document.getElementById('events-heading')!
      const bm = document.querySelector('.event-saved')!
      const tabs = document.querySelector('#departments .tab-track')!
      const inp = s.querySelector('input')!
      const c = s.querySelector('canvas')
      let cornerAlpha = 0
      if (c && c.width > 0 && c.height > 0) {
        const ctx = c.getContext('2d')!
        cornerAlpha = Math.max(
          ctx.getImageData(2, 2, 1, 1).data[3],
          ctx.getImageData(c.width - 3, c.height - 3, 1, 1).data[3],
        )
      }
      const sr = s.getBoundingClientRect()
      const hr = h2.getBoundingClientRect()
      const br = bm.getBoundingClientRect()
      const tr = tabs.getBoundingClientRect()
      const inpStyle = getComputedStyle(inp)
      return {
        glassReady: host.hasAttribute('data-glass-ready'),
        cornerAlpha,
        overlap: (sr.left < hr.right - 0.5 && sr.top < hr.bottom && sr.bottom > hr.top) || sr.right > br.left + 0.5 || sr.bottom > tr.top + 0.5,
        inpOutline: inpStyle.outlineStyle,
      }
    })
    expect(info.overlap).toBe(false)
    expect(info.inpOutline).toBe('none')
    if (expectGlass) {
      expect(info.glassReady).toBe(true)
      expect(info.cornerAlpha).toBeLessThan(15)
    }
  }
  await check(true)
  const toggle = page.locator('header').getByRole(isMobile ? 'button' : 'switch', { name: /^Motion/ })
  await (isMobile ? toggle.tap() : toggle.click())
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await check(false)
  await (isMobile ? toggle.tap() : toggle.click())
  await expect(page.locator('.event-search [data-glass-ready]')).toBeVisible({ timeout: 25000 })
  await check(true)
})

test('mobile department tabs wrap cleanly into 2 balanced rows without clipping and support keyboard navigation', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Two-row mobile Tabs layout check')
  await page.goto('/?fx=lite#departments')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  const rail = page.locator('#departments [role=radiogroup]')
  await rail.scrollIntoViewIfNeeded()
  const metrics = await rail.evaluate((el) => {
    const btns = Array.from(el.querySelectorAll('button'))
    const boxes = btns.map((b) => {
      const r = b.getBoundingClientRect()
      return { y: Math.round(r.top), h: r.height, w: r.width, clip: b.scrollWidth - b.clientWidth, oob: r.left < 0 || r.right > innerWidth }
    })
    return {
      rows: new Set(boxes.map((b) => b.y)).size,
      bad: boxes.filter((b) => b.h < 44 || b.w < 44 || b.clip > 1 || b.oob).length,
    }
  })
  expect(metrics.rows).toBe(2)
  expect(metrics.bad).toBe(0)
})

test('mobile Team tabs scroll in one horizontal row without changing selection', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile Team tab rail check')
  await page.goto('/?fx=lite#team')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  const team = page.locator('#team')
  const rail = team.locator('.nnrg-team-tabs')
  const tablist = team.getByRole('tablist', { name: 'Team departments' })
  const selected = team.locator('[role=tab][aria-selected=true]')
  await rail.scrollIntoViewIfNeeded()
  await expect(selected).toHaveText('Leadership')

  const metrics = await rail.evaluate((el) => {
    const tabs = Array.from(el.querySelectorAll('[role=tab]'))
    const boxes = tabs.map((tab) => {
      const r = tab.getBoundingClientRect()
      return {
        y: Math.round(r.top),
        h: r.height,
        w: r.width,
        clip: tab.scrollWidth - tab.clientWidth,
      }
    })
    return {
      rows: new Set(boxes.map((box) => box.y)).size,
      bad: boxes.filter((box) => box.h < 44 || box.w < 44 || box.clip > 1).length,
      overflowX: el.scrollWidth - el.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  expect(metrics.rows).toBe(1)
  expect(metrics.bad).toBe(0)
  expect(metrics.overflowX).toBeGreaterThan(0)
  expect(metrics.pageOverflow).toBeLessThanOrEqual(0)

  const scrolled = await rail.evaluate((el) => {
    el.scrollLeft = 120
    return el.scrollLeft
  })
  expect(scrolled).toBeGreaterThan(0)
  await page.waitForTimeout(150)
  await expect(selected).toHaveText('Leadership')
  await expect(tablist.getByRole('tab', { name: 'Leadership' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-leadership')

  const cse = tablist.getByRole('tab', { name: 'CSE' })
  await cse.tap()
  await expect(selected).toHaveText('CSE')
  await expect(team.locator('#team-panel')).toHaveAttribute('aria-labelledby', 'team-tab-cse')
  await expect(team).toHaveAttribute('data-team-play', 'manual')
  const mobileAnim = await team
    .locator('[data-team-card]')
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el)
      return { name: cs.animationName, duration: cs.animationDuration, delay: cs.animationDelay }
    })
  expect(mobileAnim).toEqual({ name: 'nnrg-team-card-magnetic', duration: '0.65s', delay: '0s' })
  await page.waitForTimeout(1000)
  await expect(selected).toHaveText('CSE')
})

test('static mode avoids enhanced dialog downloads and preserves the light theme and keyboard controls', async ({
  page,
}) => {
  const heavy: string[] = []
  page.on('request', (r) => {
    if (/glass-(?:layer|button|dialog)|cameraRuntime|vendor-gsap/.test(r.url())) heavy.push(r.url())
  })
  await page.addInitScript(() => {
    localStorage.setItem('nnrg.theme.v1', 'light')
    localStorage.setItem('nnrg.motion.v1', 'off')
  })
  await page.goto('/#departments')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  const link = page.getByRole('link', { name: 'Details', exact: true }).first()
  await link.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(link).toBeFocused()
  await page.goto('/saved')
  await expect(page).toHaveURL(/view=saved#departments/)
  await expect(page.getByRole('button', { name: 'Saved (0)' })).toHaveAttribute('aria-pressed', 'true')
  expect(heavy).toEqual([])
})

test('static campus reserves the final poster ratio before image decode', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nnrg.motion.v1', 'off'))
  await page.goto('/')
  const first = page.locator('.event-poster').first()
  const measure = () => first.evaluate(el => {
    const rect = el.getBoundingClientRect()
    return { width: rect.width, height: rect.height }
  })
  const before = await measure()
  expect(before.width / before.height).toBeCloseTo(16 / 9, 2)
  await page.getByRole('link', { name: 'Explore Events' }).click()
  await expect(first.locator('img')).toHaveJSProperty('naturalWidth', 800)
  expect(await measure()).toEqual(before)
})

test('a delayed graphics check respects a newer motion preference', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
    class PendingProbe {
      onmessage?: (event: MessageEvent) => void
      constructor() {
        window.addEventListener('finish-probe', () => {
          this.onmessage?.(new MessageEvent('message', { data: true }))
        }, { once: true })
        document.documentElement.dataset.probeStarted = 'true'
      }
      terminate() {}
    }
    Object.defineProperty(window, 'Worker', { value: PendingProbe })
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('data-probe-started', 'true')
  await page.evaluate(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'nnrg.motion.v1', newValue: 'off' }))
    window.dispatchEvent(new Event('finish-probe'))
  })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(page.locator('header [data-glass-host]')).toHaveCount(0)
})
