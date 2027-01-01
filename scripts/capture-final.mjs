import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromiumLaunchOptions } from './browser-launch.mjs'

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4187'
const OUT = process.env.NNRG_CAPTURE_DIR ?? '/tmp/nnrg-qa/final'
await fs.mkdir(OUT, { recursive: true })

async function waitForTotalPin(page, fallback = 4500) {
  let totalPin = 0
  for (let i = 0; i < 80; i++) {
    const res = await page.evaluate(() => {
      const dept = document.getElementById('departments')
      const pin = dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) : 0
      const expected = Math.round(window.innerHeight * (window.innerWidth / window.innerHeight <= 1 ? 3.25 : 3.7))
      return { pin, expected }
    })
    totalPin = res.pin
    if (res.pin >= res.expected - 40) return res.pin
    await page.waitForTimeout(100)
  }
  return totalPin || fallback
}

async function waitForProgress(page, frac, maxWaitMs = 7000) {
  const start = Date.now()
  while (Date.now() - start < maxWaitMs) {
    const p = await page.evaluate(() => window.__nnrgProgress)
    if (typeof p === 'number' && Math.abs(p - frac) < 0.015) break
    await page.waitForTimeout(80)
  }
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
  )
  await page.waitForTimeout(300)
}

const blurActive = async (p) => {
  await p.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await p.waitForTimeout(180)
}

const browser = await chromium.launch(
  chromiumLaunchOptions([
    '--disable-gpu-compositing',
    '--disable-gpu-rasterization',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ]),
)

try {
  // 1. Desktop 1440x900 still frames (clean context, NO recordVideo overhead)
  const dCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const dPage = await dCtx.newPage()
  const dPageErrors = []
  dPage.on('pageerror', (e) => dPageErrors.push(e.message))
  await dPage.goto(`${BASE}/?qa=1&fx=lite`, { waitUntil: 'networkidle' })
  await dPage.evaluate(() => document.fonts.ready)
  const totalPin = await waitForTotalPin(dPage, 4500)
  await dPage.waitForTimeout(1000)

  const shotD = async (frac, name) => {
    await dPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(totalPin * frac))
    await waitForProgress(dPage, frac)
    await blurActive(dPage)
    await dPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }

  await shotD(0.0, 'd-01-sky')
  await shotD(0.35, 'd-02-partial-rise')
  await shotD(0.69, 'd-03-settled-title')

  // Pointer hover sweep over line 2 ink for ruby glint capture
  for (let i = 0; i < 80; i++) {
    const ready = await dPage.evaluate(() => {
      const y = document.querySelectorAll('[data-title-line]')[1]?.getBoundingClientRect().y ?? 999
      return Boolean(window.__nnrgQA?.armed && window.__nnrgQA?.inkReady && y < 360)
    })
    if (ready) break
    await dPage.waitForTimeout(100)
  }
  await dPage.waitForTimeout(300)
  const span2 = await dPage.locator('[data-title-line]').nth(1).boundingBox()
  if (span2) {
    const sy = span2.y + span2.height * 0.26
    await dPage.mouse.move(span2.x + span2.width * 0.06, sy)
    for (let s = 1; s <= 10; s++) {
      await dPage.mouse.move(span2.x + span2.width * (0.06 + s * 0.05), sy, { steps: 2 })
      await dPage.waitForTimeout(35)
    }
    const first = await dPage.locator('[data-title-line]').first().boundingBox()
    await dPage.mouse.move(first.x + first.width * 0.04, first.y + first.height * 0.52)
    await dPage.waitForTimeout(80)
    const qaState = await dPage.evaluate(() => window.__nnrgQA)
    console.log('HOVER_QA:', JSON.stringify(qaState))
    if (dPageErrors.length > 0) {
      throw new Error(`Page errors during hover: ${dPageErrors.join('; ')}`)
    }
    if (!qaState || qaState.glowActivations < 1 || qaState.starsSpawned < 5) {
      throw new Error(`Hover starfield did not activate properly: ${JSON.stringify(qaState)}`)
    }
    await dPage.screenshot({ path: path.join(OUT, 'd-04-hover.png') })
  }

  await shotD(0.74, 'd-05-medium')
  await shotD(0.81, 'd-06-zoom')
  await shotD(0.915, 'd-07-detail')

  const scrollSection = async (id, headingSelector, name) => {
    await dPage.evaluate((sid) => {
      const el = document.getElementById(sid)
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' })
    }, id)
    await dPage.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
    )
    await dPage.waitForTimeout(300)
    await dPage.evaluate((sid) => {
      const el = document.getElementById(sid)
      if (!el) return
      const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 68)
      window.scrollTo({ top: y, behavior: 'instant' })
    }, id)
    await dPage.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
    )
    await dPage.waitForTimeout(650)
    await dPage.locator(headingSelector).waitFor({ state: 'visible', timeout: 15000 })
    await blurActive(dPage)
    await dPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  await scrollSection('departments', '#events-heading', 'd-08-departments')
  await dPage
    .getByRole('radiogroup', { name: /Filter events by department/i })
    .getByRole('radio', { name: /CSE \(AI & ML\)/i })
    .click()
  await dPage.waitForTimeout(750)
  await blurActive(dPage)
  await dPage.screenshot({ path: path.join(OUT, 'd-08b-dept-filtered.png') })
  await scrollSection('team', '#team-heading', 'd-09-team')
  await scrollSection('faq', '#faq-heading', 'd-10-faq')
  await scrollSection('arrive', '#arrive-heading', 'd-11-map')

  // Inner routes on fresh page (zero hero WebGL carryover)
  const iPage = await dCtx.newPage()
  const snapRoute = async (route, name, after) => {
    await iPage.goto(`${BASE}${route}`, { waitUntil: 'load' })
    await iPage.locator('h1').waitFor({ state: 'visible', timeout: 30000 })
    await iPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await iPage.waitForTimeout(900)
    if (after) await after(iPage)
    await blurActive(iPage)
    await iPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  // New Department stack-to-grid choreography: capture stacked top state + scrolled arranged grid state
  await snapRoute('/departments/aiml', 'd-12-deck-stack')
  await iPage.evaluate(() => window.scrollTo({ top: Math.round(window.innerHeight * 0.55), behavior: 'instant' }))
  await iPage.waitForTimeout(1000)
  await blurActive(iPage)
  await iPage.screenshot({ path: path.join(OUT, 'd-12b-deck-arranged.png') })
  await iPage.screenshot({ path: path.join(OUT, 'd-12-deck.png') })

  await snapRoute('/events', 'd-13-events')
  await iPage.getByRole('button', { name: /Save Paper Presentation/i }).first().click()
  await iPage.getByRole('searchbox').fill('Speak Sphere')
  await iPage.getByRole('button', { name: /Save Speak Sphere/i }).click()
  await iPage.waitForTimeout(300)
  await snapRoute('/saved', 'd-14-saved')
  // Each saved ticket keeps its own Register link; there is no queue page.
  await iPage.locator('[data-deck-card]').first().waitFor()
  await iPage.screenshot({ path: path.join(OUT, 'd-15-saved-register.png') })
  await dCtx.close()

  // 2. Desktop Motion Off & fx=lite
  const offCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const offPage = await offCtx.newPage()
  await offPage.goto(`${BASE}/?fx=lite`, { waitUntil: 'networkidle' })
  await offPage.locator('h1').waitFor({ state: 'visible', timeout: 15000 })
  await offPage.waitForTimeout(500)
  await offPage.screenshot({ path: path.join(OUT, 'd-16-motion-off-lite.png') })
  await offCtx.close()

  // 3. Dedicated short desktop scroll & hover video (separate from still PNG captures)
  const vidCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: OUT, size: { width: 1280, height: 800 } },
  })
  const vPage = await vidCtx.newPage()
  await vPage.goto(`${BASE}/?qa=1&fx=lite`, { waitUntil: 'networkidle' })
  const vPin = await waitForTotalPin(vPage, 4000)
  await vPage.evaluate(() => document.fonts.ready)
  for (const frac of [0.0, 0.32, 0.69]) {
    await vPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), Math.round(vPin * frac))
    await waitForProgress(vPage, frac, 4000)
  }
  const vSpan2 = await vPage.locator('[data-title-line]').nth(1).boundingBox()
  if (vSpan2) {
    const sy = vSpan2.y + vSpan2.height * 0.38
    for (let s = 0; s <= 10; s++) {
      await vPage.mouse.move(vSpan2.x + vSpan2.width * (0.1 + s * 0.08), sy, { steps: 2 })
      await vPage.waitForTimeout(40)
    }
  }
  for (const frac of [0.6, 0.81, 0.915, 0.98]) {
    await vPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), Math.round(vPin * frac))
    await waitForProgress(vPage, frac, 4000)
  }
  await vPage.evaluate(() => document.getElementById('departments').scrollIntoView({behavior:'smooth'}))
  await vPage.waitForTimeout(1100)
  await vPage.evaluate(() => window.scrollBy({top: 475, behavior:'smooth'}))
  await vPage.waitForTimeout(1050)
  const videoPath = await vPage.video()?.path()
  await vidCtx.close()
  if (videoPath) {
    const dest = path.join(OUT, 'desktop-scroll-hover.webm')
    await fs.rm(dest, { force: true })
    await fs.rename(videoPath, dest)
  }

  // 4. Mobile 390x844 DPR 3 captures
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  const mPage = await mCtx.newPage()
  await mPage.goto(`${BASE}/?qa=1&fx=lite`, { waitUntil: 'networkidle' })
  await mPage.evaluate(() => document.fonts.ready)
  const mTotal = await waitForTotalPin(mPage, 3500)
  await mPage.waitForTimeout(1000)

  const shotM = async (frac, name) => {
    await mPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(mTotal * frac))
    await waitForProgress(mPage, frac)
    await blurActive(mPage)
    await mPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  await shotM(0.0, 'm-01-sky')
  await shotM(0.69, 'm-02-settled')
  await shotM(0.81, 'm-03-zoom')
  await shotM(0.915, 'm-04-detail')

  await mPage.evaluate(() => {
    const el = document.getElementById('departments')
    if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 64), behavior: 'instant' })
  })
  await mPage.locator('#events-heading').waitFor({ state: 'visible', timeout: 10000 })
  await mPage.waitForTimeout(900)
  await blurActive(mPage)
  await mPage.screenshot({ path: path.join(OUT, 'm-05-departments.png') })
  await mPage.close()

  const mInnerPage = await mCtx.newPage()
  await mInnerPage.goto(`${BASE}/departments/aiml`, { waitUntil: 'load' })
  await mInnerPage.locator('h1').waitFor({ state: 'visible', timeout: 30000 })
  await mInnerPage.waitForTimeout(900)
  await blurActive(mInnerPage)
  await mInnerPage.screenshot({ path: path.join(OUT, 'm-06-deck.png'), timeout: 60000 })

  await mInnerPage.goto(`${BASE}/events`, { waitUntil: 'load' })
  await mInnerPage.locator('h1').waitFor({ state: 'visible', timeout: 30000 })
  await mInnerPage.waitForTimeout(900)
  await blurActive(mInnerPage)
  await mInnerPage.screenshot({ path: path.join(OUT, 'm-07-events.png'), timeout: 60000 })

  await mInnerPage.close()
  await mCtx.close()
  console.log('FINAL_CAPTURES_OK')
} finally {
  await browser.close()
}
