import anchors from '../src/scene/anchors.json' with { type: 'json' }
import { allowTestRenderer } from './glassProbe'
import { expect, test, type Page } from './fixtures'

const open = async (page: Page) => {
  await page.goto('/?fx=lite&qa=1')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
}

test('full campus at rest, title emerges behind roof, entrance zoom on same photo, and seamless fade into Events', async ({ page, isMobile }) => {
  const media: string[] = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (/^\/media\/(hero-v2|campus-|sky-|trees-|portico-|roofline-|gate-)/.test(path)) media.push(path)
  })
  await page.addInitScript(() => {
    const check = () => {
      if (scrollY !== 0) return
      if (!document.documentElement.hasAttribute('data-campus-loading')) {
        const title = document.querySelector('.nnrg-title-move')
        if (title && getComputedStyle(title).opacity !== '0') document.documentElement.dataset.flash = 'true'
      }
      requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
  await open(page)
  const title = page.locator('.nnrg-title-move')
  const world1 = page.locator('.hero-world-1')
  const { track, height } = await page.locator('#home').evaluate(el => {
    const height = el.firstElementChild!.clientHeight
    return { track: el.clientHeight - height, height }
  })
  const go = (p: number, exit = 0) => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), track * p + height * exit)
  // No curtains, no post-loading sweep, no portico/blades; single wide campus base photo at rest
  await expect(page.locator('.curtain-panel, .hero-world-2, .hero-portal-blades')).toHaveCount(0)
  await expect(page.locator('.campus-stage')).not.toHaveAttribute('data-reveal', '')
  const baseImg = await page
    .locator('.hero-world-1 [data-hero-base] img')
    .evaluate(async (img: HTMLImageElement) => {
      const probe = new Image()
      probe.src = img.currentSrc
      await probe.decode()
      return {
        complete: img.complete,
        rawWidth: probe.naturalWidth,
        currentSrc: img.currentSrc,
      }
    })
  expect(baseImg.complete).toBe(true)
  expect(baseImg.rawWidth).toBeGreaterThanOrEqual(isMobile ? 1100 : 1400)
  expect(baseImg.currentSrc).toMatch(new RegExp(`/media/campus-${isMobile ? 'm' : 'd'}-\\d+\\.(avif|webp)$`))
  await expect(page.getByText('Scroll to explore')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.locator('html')).not.toHaveAttribute('data-flash', 'true')
  await expect(title).toHaveCSS('opacity', '0')
  // Loader star canvas must stop and clear after dissolve (zero lingering loop)
  await expect.poll(() => page.evaluate(() => (document.getElementById('campus-loader-stars') as HTMLCanvasElement | null)?.width ?? -1)).toBe(0)
  expect(media.some(url => url.startsWith('/media/campus-' + (isMobile ? 'm-' : 'd-')))).toBe(true)
  expect(media.some(url => /hero-v2|gate-|portico-/.test(url))).toBe(false)

  // Scroll into title emergence: title rises cleanly behind real roof and stays risen on forward progress
  await go(0.3)
  await expect(title).toHaveCSS('opacity', '1')
  const width0 = (await world1.boundingBox())!.width
  expect(await page.evaluate(() => window.__nnrgTitleY ?? 0)).toBeGreaterThan(10)
  await go(0.55)
  await expect.poll(() => page.evaluate(() => window.__nnrgTitleY ?? 999)).toBeLessThan(1)
  await expect(title).toHaveCSS('opacity', '1')
  expect((await world1.boundingBox())!.width / width0).toBeCloseTo(1, 3)
  const stars = () => page.evaluate(() => window.__nnrgQA?.ambientStarsSpawned ?? 0)
  await expect.poll(stars).toBeGreaterThan(0)

  // No dissolve while the four pillars move into frame.
  await go(0.92)
  const peak = isMobile ? 1.48 : 1.34
  const scale = async () => (await world1.boundingBox())!.width / width0
  await expect.poll(scale).toBeGreaterThan(1.15)
  const beforeFade = await scale()
  await expect(page.locator('.hero-fade-veil')).toHaveCSS('opacity', '0')
  expect(await page.evaluate(() => window.__nnrgTitleY ?? 999)).toBeLessThan(1)
  expect(media.some(url => url.includes('portico-'))).toBe(false)
  await expect.poll(stars).toBeGreaterThan(await stars())

  const veil = page.locator('.hero-fade-veil')
  const fade = () => veil.evaluate(el => Number(getComputedStyle(el).opacity))
  await go(1, 0.2)
  await expect(page.locator('#events-heading')).toBeInViewport()
  await expect.poll(fade).toBeGreaterThan(0)
  const entering = await scale()
  expect(entering).toBeGreaterThan(beforeFade)
  await go(1, 0.5)
  await expect.poll(fade).toBeGreaterThan(0.4)
  await expect.poll(scale).toBeGreaterThan(entering)
  expect(await scale()).toBeCloseTo(peak, 2)
  await go(1, 0.2)
  await expect.poll(scale).toBeCloseTo(entering, 3)

  // Seamless fade into Events (no blades, no lingering rAF loop)
  await page.locator('#departments').evaluate(el => el.scrollIntoView({ behavior: 'instant' }))
  await expect(page.locator('#events-heading')).toBeInViewport()
  await expect.poll(() => page.evaluate(() => window.__nnrgQA?.rafActive)).toBe(false)

  // Reverse scroll back to visible title wakes stars; scroll to 0 hides title cleanly behind roof
  await go(0.5)
  await expect.poll(stars).toBeGreaterThan(await stars())
  await go(0)
  await expect(title).toHaveCSS('opacity', '0')
})

test('camera keeps the roof, title and pillar centre clear across aspect ratios', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Explicitly sizes the viewport from phone to ultrawide')
  await open(page)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024],
    [1024, 768], [1440, 900], [2560, 1080], [2560, 900], [3440, 1080]]) {
    await page.setViewportSize({ width, height })
    const model = width / height <= 0.8 ? anchors.mobile : anchors.desktop
    const camera = await page.evaluate(async ({ master, portico, signTopY }) => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const go = async (p: number, exit = 0) => {
        const height = rect('.campus-stage').height
        scrollTo(0, (rect('#home').height - height) * p + height * exit)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      }
      const centred = (selector: string) => {
        const box = rect(selector)
        return Math.abs(box.left + box.width / 2 - innerWidth / 2) < 1
      }
      let fixed = true
      for (const p of [0, 0.22, 0.42, 0.67, 0.85, 0.55]) {
        await go(p)
        fixed &&= centred('.campus-actions') && centred('.campus-actions a') && centred('.hero-reveal')
      }
      const lifted = rect('h1')
      await go(0.92)
      const world = rect('.hero-world')
      const title = rect('h1')
      const cta = rect('.campus-actions a')
      await go(1, 0.24)
      const end = rect('.hero-world')
      const x = end.x + end.width * (portico.colLeftOuter + portico.colRightOuter) / (2 * master.w)
      const steps = world.y + world.height * portico.stepsBottom / master.h
      const sign = world.y + world.height * signTopY / master.h
      const covered = world.left <= 1 && world.right >= innerWidth - 1 && world.top <= 1 && world.bottom >= innerHeight - 1
      const clear = cta.top >= steps
      const fits = title.left >= 0 && title.right <= innerWidth && title.top > rect('header').bottom &&
        title.top <= lifted.top + 1 && title.bottom < sign
      await go(0)
      const home = rect('.campus-actions a')
      return { fixed, covered, fits, clear, centred: Math.abs(x - innerWidth / 2) < 1,
        restored: Math.abs(home.left + home.width / 2 - innerWidth / 2) < 1 }
    }, model)
    expect(camera, `${width}×${height}`).toEqual({ fixed: true, covered: true, fits: true, clear: true, centred: true, restored: true })
  }
})

test('Reveal title stops at full lift, supports interruption and resumes into Explore', async ({ page, isMobile }) => {
  await open(page)
  const reveal = page.getByRole('button', { name: 'Reveal title' })
  const explore = page.getByRole('link', { name: 'Explore Events' })
  const activate = () => isMobile ? reveal.tap() : reveal.press('Enter')
  const world = page.locator('.hero-world')
  const initial = (await world.boundingBox())!.width
  const lift = await page.locator('#home').evaluate(el =>
    Math.round(0.55 * (el.clientHeight - el.firstElementChild!.clientHeight)),
  )
  await activate()
  await page.waitForFunction(() => scrollY > 40)
  await page.keyboard.press('Escape')
  const stopped = await page.evaluate(() => scrollY)
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => scrollY)).toBe(stopped)
  expect(stopped).toBeLessThan(lift)
  await activate()
  await expect(reveal).toBeHidden()
  await expect(page.locator('.nnrg-title-move')).toHaveCSS('opacity', '1')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => scrollY)).toBe(lift)
  expect(await page.evaluate(() => window.__nnrgTitleY)).toBe(0)
  expect((await world.boundingBox())!.width).toBeCloseTo(initial, 1)
  await expect(page.locator('.hero-fade-veil')).toHaveCSS('opacity', '0')
  expect(new URL(page.url()).hash).toBe('')
  await page.evaluate(() => scrollTo(0, 0))
  await expect(reveal).toBeVisible()
  await activate()
  await expect(reveal).toBeHidden()
  await (isMobile ? explore.tap() : explore.press('Enter'))
  await expect(page.locator('#events-heading')).toBeFocused()
  await expect(page).toHaveURL(/#departments$/)
  await page.goBack()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(lift)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(reveal).toBeHidden()
  await expect(page.locator('.nnrg-title-move')).toHaveCSS('opacity', '1')
})

test('a fresh Events link overrides an old homepage offset and reverse scroll wakes the stars', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('nnrg.scroll./default', '100'))
  await page.goto('/?fx=lite&qa=1#events')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect.poll(() => page.evaluate(() => {
    const header = document.querySelector('header')!
    return Math.abs(document.getElementById('departments')!.getBoundingClientRect().top - header.offsetHeight)
  })).toBeLessThan(2)
  await page.locator('#home').evaluate(el => scrollTo(0, (el.clientHeight - innerHeight) * 0.3))
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await expect.poll(() => page.evaluate(() => window.__nnrgQA?.ambientStarsSpawned ?? 0)).toBeGreaterThan(1)
  await expect(page.locator('.nnrg-title-move')).toBeInViewport()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(page.locator('.nnrg-title-move')).toHaveCSS('opacity', '1')
  await page.getByRole('link', { name: 'Explore Events' }).press('Enter')
  await expect(page.locator('#events-heading')).toBeFocused()
  await expect(page.locator('#events-heading')).toBeInViewport()
})

test('Explore follows the remaining camera, then hands off to the event heading', async ({
  page,
  isMobile,
}) => {
  await open(page)
  await page.evaluate(() => {
    const samples: number[][] = []
    Object.assign(window, { samples })
    const veil = document.querySelector('.hero-fade-veil')!
    const heading = document.getElementById('events-heading')!
    function sample() {
      samples.push([scrollY, window.__nnrgProgress ?? 0, window.__nnrgZoom ?? 1,
        Number(getComputedStyle(veil).opacity), heading.getBoundingClientRect().top])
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
  for (const fraction of [0.22, 0.44, 0.66, 0.86, 0.98]) {
    // Frames are sparse on a busy host and the glide is slower, so allow a wider band per fraction.
    expect(samples.some(([, p]) => Math.abs(p - fraction) < 0.07)).toBe(true)
  }
  const fading = samples.filter(([, , , opacity]) => opacity > 0 && opacity < 1)
  expect(fading.length).toBeGreaterThan(1)
  expect(fading.at(-1)![2]).toBeGreaterThan(fading[0][2])
  expect(fading.some(([, , , opacity, headingTop]) => opacity < 0.4 && headingTop < page.viewportSize()!.height)).toBe(true)
  const steps = samples.slice(1).map(([y], i) => y - samples[i][0])
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1)
  expect(Math.max(...steps)).toBeLessThan(page.viewportSize()!.height / 4)
  await page.goBack()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(page.locator('.nnrg-title-move')).toHaveCSS('opacity', '0')
  await page.goForward()
  await expect(page.locator('#events-heading')).toBeInViewport()
})

test('wheel, keyboard, touch and navigation can interrupt Explore', async ({ page, isMobile }) => {
  const explore = page.getByRole('link', { name: 'Explore Events' })
  for (const method of isMobile ? ['touch', 'navigation'] : ['wheel', 'keyboard', 'navigation']) {
    await open(page)
    await explore.click()
    await page.waitForFunction(() => scrollY > 80)
    if (method === 'navigation') {
      await page.locator('header').getByRole('link', { name: 'Register', exact: true }).click()
      await expect(page.locator('#events-heading')).toBeInViewport()
    } else if (method === 'touch') await page.touchscreen.tap(50, 260)
    else if (method === 'wheel') await page.mouse.wheel(0, -50)
    else await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
    // A header link starts the page's own section glide. Wait for it to arrive, then the page must hold.
    if (method === 'navigation') {
      for (let quiet = 0, last = -1; quiet < 3;) {
        await page.waitForTimeout(250)
        const now = await page.evaluate(() => scrollY)
        quiet = now === last ? quiet + 1 : 0
        last = now
      }
    }
    const y = await page.evaluate(() => scrollY)
    await page.waitForTimeout(320)
    expect(await page.evaluate(() => scrollY)).toBe(y)
  }
})

test('Explore keeps a bounded, continuous glide when frames arrive slowly', async ({ page, isMobile }) => {
  // Deliver animation frames about three times a second once the page is ready.
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    const caf = window.cancelAnimationFrame.bind(window)
    const slow = new Map<number, number>()
    let id = 0
    window.requestAnimationFrame = (callback) => {
      if (!(window as Window & { slowFrames?: boolean }).slowFrames) return raf(callback)
      const key = --id
      slow.set(key, window.setTimeout(() => { slow.delete(key); raf(callback) }, 300))
      return key
    }
    window.cancelAnimationFrame = (key) => {
      if (slow.has(key)) { clearTimeout(slow.get(key)); slow.delete(key) } else caf(key)
    }
  })
  await open(page)
  await page.evaluate(() => {
    const samples: number[] = []
    Object.assign(window, { samples, slowFrames: true })
    const sample = () => { samples.push(scrollY); if (!location.hash) window.setTimeout(sample, 40) }
    sample()
  })
  const explore = page.getByRole('link', { name: 'Explore Events' })
  const started = Date.now()
  await (isMobile ? explore.tap() : explore.click())
  await expect(page).toHaveURL(/#departments$/, { timeout: 18000 })
  const took = Date.now() - started
  await expect(page.locator('#events-heading')).toBeInViewport()
  await expect(page.locator('#events-heading')).toBeFocused()
  const samples = await page.evaluate(() => (window as Window & { samples?: number[] }).samples!)
  // The unbounded 50 ms step needed about ten seconds here.
  expect(took).toBeLessThan(5000)
  expect(new Set(samples.filter(y => y > samples[0])).size).toBeGreaterThanOrEqual(5)
  const steps = samples.slice(1).map((y, i) => y - samples[i])
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1)
})

test('constrained devices use CSS Liquid Glass while keeping lightweight motion, and reduced motion stays static', async ({
  page,
  isMobile,
}) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 1 }))
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
  await expect(page.locator('html')).toHaveAttribute('data-glass-mode', 'css')
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'on')
  expect(
    requests.filter((u) => /glass-layer|glass-button|glass-dialog|glass-sweep|portico-|gate-/.test(u)),
  ).toEqual([])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
  await expect(page.locator('#home + #departments')).toHaveCount(1)
  // Static Events begins right after the hero stage. On touch devices the stage reserves up to
  // 96px for a collapsing toolbar, so it may start below the fold by that amount, never above it.
  await expect
    .poll(() =>
      page.locator('#departments').evaluate((e) => {
        const top = Math.round(e.getBoundingClientRect().top)
        const stage = document.querySelector<HTMLElement>('.campus-stage')!.offsetHeight
        return top === stage && top - innerHeight >= 0 && top - innerHeight <= 96
      }),
    )
    .toBe(true)
  await page.getByRole('link', { name: 'Explore Events' }).click()
  await expect(page.locator('#events-heading')).toBeInViewport({ timeout: 2500 })
  const photo = page.locator('#about img')
  await photo.scrollIntoViewIfNeeded()
  await expect(page.locator('#about picture')).toHaveAttribute('data-photo-state', 'ready')
  await photo.evaluate((img: HTMLImageElement) => img.decode())
  expect(await photo.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain(
    isMobile ? 'about-m' : 'about-d',
  )
  await expect(page.locator('#team [aria-pressed]')).toHaveCount(0)
  await page.goto('/#team', { waitUntil: 'networkidle' })
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  await expect(page.locator('.event-card').first()).toHaveCSS('animation-name', 'none')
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
  await expect(page.locator('header').getByRole('link', { name: 'Register', exact: true }))
    .toHaveAttribute('href', '/#departments')
  await expect(page.locator('.event-actions a')).toHaveText(['Details', 'Register'])
})

test('Team rotates only the spotlight and keeps manual choices in the active group', async ({ page, isMobile }) => {
  await open(page)
  const team = page.locator('#team')
  const active = team.locator('[role=radio][aria-checked=true]')
  const spotlight = team.locator('.team-billing strong')
  const rows = team.locator('[data-team-card] button')
  await team.evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))
  await expect(spotlight).toHaveAttribute('data-name', 'Mr. Nalla Prashanth Reddy')
  await expect(active).toHaveText('Leadership')
  await (isMobile ? rows.first().tap() : rows.first().click())
  await expect(spotlight).toHaveAttribute('data-name', 'Sri Nalla Narasimha Reddy')
  await expect(rows.first()).toHaveAttribute('aria-current', 'true')
  await team.getByRole('button', { name: 'Pause spotlight' }).click()
  await expect(team.getByRole('button', { name: 'Play spotlight' })).toBeVisible()
  await rows.first().press('End')
  await expect(spotlight).toHaveAttribute('data-name', 'Mr. K. Sreekanth')
  await expect(rows.last()).toBeFocused()
  await rows.last().evaluate(el => el.scrollIntoView({ block: 'center' }))
  const stage = team.locator('.team-stage')
  await expect(stage).toHaveCSS('position', 'relative')
  if (isMobile) {
    const gap = await stage.evaluate(el => {
      const first = document.querySelector('[data-team-card]')!
      return first.getBoundingClientRect().top - el.getBoundingClientRect().bottom
    })
    expect(gap).toBeGreaterThan(0)
  }
  await team.getByRole('radio', { name: 'CSE', exact: true }).click()
  await expect(active).toHaveText('CSE')
  await expect(team.locator('.team-rotation')).toHaveCount(0)
})

test('all departments keep cards readable without inline transforms during scroll', async ({
  page,
  isMobile,
}) => {
  await page.goto('/events?fx=lite')
  const group = page.getByRole('radiogroup', { name: /Filter events/ })
  const cards = page.locator('[data-deck-card]')
  for (const [i, count] of [6, 6, 6, 8, 6, 3, 2].entries()) {
    const option = group.getByRole('radio').nth(i)
    await (isMobile ? option.tap() : option.click())
    await expect(option).toHaveAttribute('aria-checked', 'true')
    await expect(cards).toHaveCount(count)
    const snapshot = () => cards.evaluateAll(items => items.map(el => ({
      id: el.getAttribute('data-deck-card'),
      transform: (el as HTMLElement).style.transform,
    })))
    const before = await snapshot()
    expect(before.every(card => !card.transform)).toBe(true)
    const last = cards.last().getByRole('link', { name: 'Details', exact: true })
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    await expect(cards.last()).toHaveCSS('opacity', '1')
    expect(await snapshot()).toEqual(before)
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  }
})

test('logo loader waits for delayed photo, does not dismiss on tap, replays on warm refresh, and falls back on error', async ({
  page,
}) => {
  let release: () => void = () => {}
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(/\/media\/campus-[dm]-\d+\.(avif|webp)/, async (route) => {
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
  await page.route(/\/media\/campus-[dm]-\d+\.(avif|webp)/, (route) => route.abort())
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  await expect(page.getByRole('link', { name: 'Explore Events' })).toBeVisible()
})

test('events search keeps genuine glass without white box or overlap across Liquid Glass toggles', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebGL2 glass verification runs in Chromium')
  await page.addInitScript(() => {
    localStorage.setItem('nnrg.theme.v1', 'light')
    localStorage.setItem('nnrg.glass.v1', 'on')
  })
  await allowTestRenderer(page)
  await page.goto('/events?fx=full')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '', { timeout: 15000 })
  await expect(page.locator('.event-search [data-glass-ready]')).toBeVisible({ timeout: 30000 })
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
      const intersects = (a: DOMRect, b: DOMRect) =>
        !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5)
      return {
        glassReady: host.hasAttribute('data-glass-ready'),
        cornerAlpha,
        overlap: intersects(sr, hr) || intersects(sr, br) || intersects(sr, tr),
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
  const toggle = page.locator('header').getByRole(isMobile ? 'button' : 'switch', { name: /^Liquid Glass/ })
  await (isMobile ? toggle.tap() : toggle.click())
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'off')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on')
  await expect(page.locator('[data-glass-host]')).toHaveCount(0)
  await check(false)
  await (isMobile ? toggle.tap() : toggle.click())
  await expect(page.locator('html')).toHaveAttribute('data-glass', 'on')
  await expect(page.locator('.event-search [data-glass-ready]')).toBeVisible({ timeout: 30000 })
  await check(true)
})

test('mobile tabs wrap cleanly into 2 balanced rows without clipping and support keyboard navigation', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Two-row mobile Tabs layout check')
  await page.goto('/?fx=lite#departments')
  await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
  for (const id of ['departments', 'team']) {
    const rail = page.locator(`#${id} [role=radiogroup]`)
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
  }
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
  await expect(page.getByRole('button', { name: 'Saved 0' })).toHaveAttribute('aria-pressed', 'true')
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
