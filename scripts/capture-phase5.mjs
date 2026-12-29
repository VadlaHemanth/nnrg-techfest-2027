import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromiumLaunchOptions } from './browser-launch.mjs'

const BASE = 'http://127.0.0.1:4173'
const OUT = '/home/ubuntu/.gemini/antigravity-cli/brain/02942294-3feb-4d21-8448-53d49e1e1579/shots/phase5'
await fs.mkdir(OUT, { recursive: true })

const browser = await chromium.launch(
  chromiumLaunchOptions([
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ]),
)

try {
  // 1. Desktop Optics Lab check
  const labCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const labPage = await labCtx.newPage()
  const labErrors = []
  labPage.on('console', (m) => {
    if (m.type() === 'error') labErrors.push(m.text())
  })
  labPage.on('pageerror', (e) => labErrors.push(e.message))

  await labPage.goto(`${BASE}/__lab`, { waitUntil: 'networkidle' })
  await labPage.waitForTimeout(1000)
  const labCanvasCount = await labPage.locator('canvas').count()
  const labSearch = labPage.getByRole('searchbox').or(labPage.getByLabel('Search events')).first()
  await labSearch.click().catch(() => {})
  await labPage.keyboard.type('Speak')
  await labPage.waitForTimeout(450)
  await labPage.screenshot({ path: path.join(OUT, 'lab-desktop.png') })
  console.log('LAB', { canvasCount: labCanvasCount, errors: labErrors })
  await labCtx.close()

  // 2. Desktop Hero Phase 5 (1440x900)
  const dCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    hasTouch: false,
  })
  const dPage = await dCtx.newPage()
  const dErrors = []
  dPage.on('console', (m) => {
    if (m.type() === 'error') dErrors.push(m.text())
  })
  dPage.on('pageerror', (e) => dErrors.push(e.message))

  await dPage.goto(`${BASE}/?qa=1`, { waitUntil: 'networkidle' })
  await dPage.evaluate(() => document.fonts.ready)
  await dPage.waitForTimeout(900)

  const totalPin = await dPage.evaluate(() => {
    const dept = document.getElementById('departments')
    return dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) : 4500
  })
  console.log('DESKTOP_TOTAL_PIN', totalPin)

  const scrollToFrac = async (frac, name) => {
    await dPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(totalPin * frac))
    await dPage.waitForTimeout(950)
    await dPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }

  await scrollToFrac(0.0, 'd-01-assembled')
  await scrollToFrac(0.24, 'd-02-partial-rise')
  await scrollToFrac(0.42, 'd-03-settled-idle')

  const qaBefore = await dPage.evaluate(() => ({ ...window.__nnrgQA }))
  // Deliberate hover across the visible painted ink of "NNRG" / "TECH FEST 2027"
  const h1Box = await dPage.locator('h1').boundingBox()
  if (h1Box) {
    // Move to sky above first -> shouldn't trigger
    await dPage.mouse.move(h1Box.x + h1Box.width * 0.5, Math.max(8, h1Box.y - 30))
    await dPage.waitForTimeout(180)
    const qaSky = await dPage.evaluate(() => ({ ...window.__nnrgQA }))
    // Sweep swiftly across upper visible part of "TECH FEST 2027" (middle-left of line 2)
    const ty = h1Box.y + h1Box.height * 0.62
    await dPage.mouse.move(h1Box.x + h1Box.width * 0.14, ty)
    await dPage.waitForTimeout(90)
    for (let step = 1; step <= 8; step++) {
      await dPage.mouse.move(h1Box.x + h1Box.width * (0.14 + step * 0.08), ty, { steps: 3 })
      await dPage.waitForTimeout(20)
    }
    await dPage.waitForTimeout(80)
    await dPage.screenshot({ path: path.join(OUT, 'd-04-hover-glint.png') })
    const qaHover = await dPage.evaluate(() => ({ ...window.__nnrgQA }))
    console.log('HOVER_QA', { qaBefore, qaSky, qaHover, h1Box })
  }

  await scrollToFrac(0.58, 'd-05-medium')
  await scrollToFrac(0.81, 'd-06-portico')
  await scrollToFrac(0.92, 'd-07-gate-open')
  await scrollToFrac(0.995, 'd-08-threshold')
  console.log('DESKTOP_ERRORS', dErrors)
  await dCtx.close()

  // 3. Desktop Motion Off
  const offCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  const offPage = await offCtx.newPage()
  await offPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await offPage.waitForTimeout(600)
  await offPage.screenshot({ path: path.join(OUT, 'd-09-motion-off.png') })
  await offCtx.close()

  // 4. Mobile Hero Phase 5 (390x844 DPR 3)
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  const mPage = await mCtx.newPage()
  const mErrors = []
  mPage.on('console', (m) => {
    if (m.type() === 'error') mErrors.push(m.text())
  })
  mPage.on('pageerror', (e) => mErrors.push(e.message))

  await mPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await mPage.waitForTimeout(900)
  const mTotal = await mPage.evaluate(() => {
    const dept = document.getElementById('departments')
    return dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) : 3500
  })
  console.log('MOBILE_TOTAL_PIN', mTotal)
  const mShot = async (frac, name) => {
    await mPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(mTotal * frac))
    await mPage.waitForTimeout(850)
    await mPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  await mShot(0.0, 'm-01-assembled')
  await mShot(0.42, 'm-02-settled')
  await mShot(0.58, 'm-03-medium')
  await mShot(0.81, 'm-04-portico')
  await mShot(0.92, 'm-05-gate-open')
  console.log('MOBILE_ERRORS', mErrors)
  await mCtx.close()
} finally {
  await browser.close()
}
