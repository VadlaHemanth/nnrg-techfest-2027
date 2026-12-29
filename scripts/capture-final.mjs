import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromiumLaunchOptions } from './browser-launch.mjs'

const BASE = 'http://127.0.0.1:4173'
const OUT = '/home/ubuntu/.gemini/antigravity-cli/brain/02942294-3feb-4d21-8448-53d49e1e1579/shots/final'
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
  // 1. Desktop 1440x900 frames + short scroll/hover video
  const dCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: OUT, size: { width: 1280, height: 800 } },
  })
  const dPage = await dCtx.newPage()
  await dPage.goto(`${BASE}/?qa=1`, { waitUntil: 'networkidle' })
  await dPage.evaluate(() => document.fonts.ready)
  await dPage.waitForTimeout(800)

  const totalPin = await dPage.evaluate(() => {
    const dept = document.getElementById('departments')
    return dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) : 4500
  })

  const shotD = async (frac, name) => {
    await dPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(totalPin * frac))
    await dPage.waitForTimeout(750)
    await dPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }

  await shotD(0.0, 'd-01-assembled')
  await shotD(0.26, 'd-02-partial-rise')
  await shotD(0.42, 'd-03-settled-title')

  // Pointer hover sweep over line 2 ink for video & capture
  const h1Box = await dPage.locator('h1').boundingBox()
  if (h1Box) {
    const ty = h1Box.y + h1Box.height * 0.62
    await dPage.mouse.move(h1Box.x + h1Box.width * 0.14, ty)
    for (let s = 1; s <= 9; s++) {
      await dPage.mouse.move(h1Box.x + h1Box.width * (0.14 + s * 0.075), ty, { steps: 3 })
      await dPage.waitForTimeout(30)
    }
    await dPage.waitForTimeout(70)
    await dPage.screenshot({ path: path.join(OUT, 'd-04-hover.png') })
  }

  await shotD(0.58, 'd-05-medium')
  await shotD(0.81, 'd-06-portico')
  await shotD(0.915, 'd-07-gate-open')

  // Scroll into home sections
  const scrollSection = async (id, name) => {
    await dPage.evaluate((sid) => {
      document.getElementById(sid)?.scrollIntoView({ behavior: 'instant' })
    }, id)
    await dPage.waitForTimeout(700)
    await dPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  await scrollSection('departments', 'd-08-departments')
  await scrollSection('team', 'd-09-team')
  await scrollSection('faq', 'd-10-faq')
  await scrollSection('arrive', 'd-11-map')

  // Inner routes
  await dPage.goto(`${BASE}/departments/aiml`, { waitUntil: 'networkidle' })
  await dPage.waitForTimeout(500)
  await dPage.screenshot({ path: path.join(OUT, 'd-12-deck.png') })

  await dPage.goto(`${BASE}/events`, { waitUntil: 'networkidle' })
  await dPage.waitForTimeout(600)
  await dPage.screenshot({ path: path.join(OUT, 'd-13-events.png') })

  // Save 2 events and capture Saved & Register queue
  await dPage.getByRole('button', { name: /Save Speak Sphere/i }).click()
  await dPage.getByRole('button', { name: /Save Paper Presentation/i }).first().click()
  await dPage.goto(`${BASE}/saved`, { waitUntil: 'networkidle' })
  await dPage.waitForTimeout(450)
  await dPage.screenshot({ path: path.join(OUT, 'd-14-saved.png') })

  await dPage.goto(`${BASE}/register?mode=saved`, { waitUntil: 'networkidle' })
  await dPage.waitForTimeout(450)
  await dPage.screenshot({ path: path.join(OUT, 'd-15-register-queue.png') })

  const videoPath = await dPage.video()?.path()
  await dCtx.close()
  if (videoPath) {
    await fs.rename(videoPath, path.join(OUT, 'desktop-scroll-hover.webm')).catch(() => {})
  }

  // 2. Desktop Motion Off & fx=lite
  const offCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const offPage = await offCtx.newPage()
  await offPage.goto(`${BASE}/?fx=lite`, { waitUntil: 'networkidle' })
  await offPage.waitForTimeout(500)
  await offPage.screenshot({ path: path.join(OUT, 'd-16-motion-off-lite.png') })
  await offCtx.close()

  // 3. Mobile 390x844 DPR 3 captures
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  const mPage = await mCtx.newPage()
  await mPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await mPage.evaluate(() => document.fonts.ready)
  await mPage.waitForTimeout(900)
  const mTotal = await mPage.evaluate(() => {
    const dept = document.getElementById('departments')
    return dept ? Math.max(0, dept.getBoundingClientRect().top + window.scrollY - window.innerHeight) : 3500
  })

  const shotM = async (frac, name) => {
    await mPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(mTotal * frac))
    await mPage.waitForTimeout(850)
    await mPage.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  await shotM(0.0, 'm-01-assembled')
  await shotM(0.42, 'm-02-settled')
  await shotM(0.81, 'm-03-portico')
  await shotM(0.915, 'm-04-gate-open')

  await mPage.evaluate(() => document.getElementById('departments')?.scrollIntoView({ behavior: 'instant' }))
  await mPage.waitForTimeout(500)
  await mPage.screenshot({ path: path.join(OUT, 'm-05-departments.png') })

  await mPage.goto(`${BASE}/departments/aiml`, { waitUntil: 'networkidle' })
  await mPage.waitForTimeout(500)
  await mPage.screenshot({ path: path.join(OUT, 'm-06-deck.png') })

  await mPage.goto(`${BASE}/events`, { waitUntil: 'networkidle' })
  await mPage.waitForTimeout(500)
  await mPage.screenshot({ path: path.join(OUT, 'm-07-events.png') })

  await mCtx.close()
  console.log('FINAL_CAPTURES_OK')
} finally {
  await browser.close()
}
