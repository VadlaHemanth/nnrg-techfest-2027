import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'

import { chromiumLaunchOptions } from './browser-launch.mjs'

const URL = 'https://aiml-ds-lander-2027-tech-fest.vercel.app/'
const OUT_DIR = path.resolve('docs/source')
const SHOTS_DIR = path.join(OUT_DIR, 'live-screenshots')

await fs.mkdir(SHOTS_DIR, { recursive: true })

const browser = await chromium.launch(chromiumLaunchOptions())
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 })
  await page.waitForTimeout(800)

  await page.screenshot({ path: path.join(SHOTS_DIR, 'live-hero.png') })

  const heroCopy = await page.evaluate(() => ({
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
    kicker: document.querySelector('.x-kicker')?.textContent?.trim() || '',
    h1: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() || '',
    lead: document.querySelector('.x-lead')?.textContent?.trim() || '',
    pills: Array.from(document.querySelectorAll('.x-pills li')).map((el) => el.textContent?.trim()),
    ctas: Array.from(document.querySelectorAll('.x-cta a')).map((a) => ({
      text: a.textContent?.replace(/\s+/g, ' ').trim(),
      href: a.getAttribute('href'),
    })),
    navLinks: Array.from(document.querySelectorAll('#xLinks a')).map((a) => ({
      text: a.textContent?.trim(),
      href: a.getAttribute('href'),
    })),
    aboutEyebrow: document.querySelector('#about .x-eyebrow')?.textContent?.trim() || '',
    aboutTitle: document.querySelector('#aboutT')?.textContent?.trim() || '',
    aboutBody: document.querySelector('#about .x-big')?.textContent?.trim() || '',
    eventsEyebrow: document.querySelector('#events .x-eyebrow')?.textContent?.trim() || '',
    eventsTitle: document.querySelector('#evT')?.textContent?.trim() || '',
    eventsSub: document.querySelector('#events .x-sub')?.textContent?.trim() || '',
    howEyebrow: document.querySelector('.x-how .x-eyebrow')?.textContent?.trim() || '',
    howTitle: document.querySelector('#howT')?.textContent?.trim() || '',
    howSub: document.querySelector('.x-how .x-sub')?.textContent?.trim() || '',
    howSteps: Array.from(document.querySelectorAll('.x-step')).map((s) => ({
      num: s.querySelector('.n')?.textContent?.trim(),
      title: s.querySelector('h3')?.textContent?.trim(),
      body: s.querySelector('p')?.textContent?.trim(),
    })),
    faqEyebrow: document.querySelector('#faq .x-eyebrow')?.textContent?.trim() || '',
    faqTitle: document.querySelector('#faqT')?.textContent?.trim() || '',
    footerText: document.querySelector('.x-foot p')?.textContent?.trim() || '',
    footerCopy: document.querySelector('.x-foot small')?.textContent?.trim() || '',
    footerGroups: Array.from(document.querySelectorAll('.x-foot-in > div')).slice(1).map((d) => ({
      heading: d.querySelector('h4')?.textContent?.trim(),
      links: Array.from(d.querySelectorAll('a')).map((a) => ({
        text: a.textContent?.trim(),
        href: a.getAttribute('href'),
      })),
    })),
  }))

  // Exercise department tiles and filters
  const tiles = await page.locator('#xTiles .x-tile').evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute('data-d'),
      name: el.querySelector('b')?.textContent?.trim(),
      countText: el.querySelector('small')?.textContent?.trim(),
    })),
  )

  const filterResults = {}
  const filterButtons = page.locator('#xFilters .x-filter')
  const fCount = await filterButtons.count()
  for (let i = 0; i < fCount; i++) {
    const btn = filterButtons.nth(i)
    const fid = await btn.getAttribute('data-f')
    await btn.click()
    await page.waitForTimeout(100)
    filterResults[fid] = await page.locator('#xGrid a.x-ev').evaluateAll((els) =>
      els.map((a) => ({
        deptLabel: a.querySelector('.x-badge')?.textContent?.trim(),
        name: a.querySelector('h3')?.textContent?.trim(),
        href: a.getAttribute('href'),
        img: a.querySelector('img')?.getAttribute('src') || null,
      })),
    )
  }

  // Click a tile to verify tile->filter interaction
  await page.locator('#xTiles .x-tile[data-d="cse"]').click()
  await page.waitForTimeout(150)
  const cseTilePressed = await page.locator('#xFilters .x-filter[data-f="cse"]').getAttribute('aria-pressed')
  // Reset to all
  await page.locator('#xFilters .x-filter[data-f="all"]').click()
  await page.waitForTimeout(150)
  await page.locator('#events').scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(SHOTS_DIR, 'live-events.png') })

  // Walk team book
  await page.locator('#team').scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  const autoBtn = page.locator('#tfbAuto')
  const autoPressed = await autoBtn.getAttribute('aria-pressed')
  if (autoPressed === 'true') await autoBtn.click()
  await page.locator('#tfbCover').click().catch(() => {})
  await page.waitForTimeout(300)
  const chipButtons = page.locator('#tfbChips button')
  const chipCount = await chipButtons.count()
  const teamWalk = []
  for (let i = 0; i < chipCount; i++) {
    const chip = chipButtons.nth(i)
    const label = (await chip.textContent())?.trim()
    await chip.click()
    await page.waitForTimeout(950)
    const bookText = await page.evaluate((idx) => {
      const liveText = document.querySelector('#tfbLive')?.textContent?.trim() || ''
      const visibleCards = Array.from(document.querySelectorAll('#tfbBook .card')).map((c) => c.textContent?.replace(/\s+/g, ' ').trim())
      const tbdCount = Array.from(document.querySelectorAll('#tfbBook .tbd, #tfbBook .person, #tfbBook li, #tfbBook .row')).filter((el) => /to be|announced|tbd|soon|—/i.test(el.textContent || '')).length
      const sampleNullHtml = Array.from(document.querySelectorAll('#tfbBook .pcard, #tfbBook .card, #tfbBook .page'))
        .slice(0, 6)
        .map((el) => el.innerHTML.slice(0, 1200))
      return { liveText, visibleCardsCount: visibleCards.length, sampleCards: visibleCards.slice(0, 12), tbdCount, sampleNullHtml: idx === 3 ? sampleNullHtml : undefined }
    }, i)
    teamWalk.push({ chip: label, ...bookText })
    if (i === 0 || i === 3) {
      await page.screenshot({ path: path.join(SHOTS_DIR, `live-team-${i}.png`) })
    }
  }

  // Capture exact HTML rendering of one populated page and one null page from #tfbBook
  const eceSnippet = await page.evaluate(() => {
    const pages = Array.from(document.querySelectorAll('#tfbBook .page'))
    const ecePages = pages.filter((p) => (p.textContent || '').includes('ECE Department'))
    return ecePages.map((p) => p.innerHTML.slice(0, 3000))
  })

  // Open all FAQs
  await page.locator('#faq').scrollIntoViewIfNeeded()
  const faqs = await page.locator('#faq details').evaluateAll((els) =>
    els.map((d) => {
      d.setAttribute('open', 'true')
      return {
        q: d.querySelector('summary')?.textContent?.trim(),
        a: d.querySelector('p')?.textContent?.trim(),
      }
    }),
  )
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(SHOTS_DIR, 'live-faq-footer.png') })

  const inventory = {
    sourceUrl: URL,
    capturedAt: new Date().toISOString(),
    heroCopy,
    tiles,
    cseTilePressed,
    totalEventsRendered: filterResults.all?.length ?? 0,
    countsByFilter: Object.fromEntries(Object.entries(filterResults).map(([k, v]) => [k, v.length])),
    events: filterResults.all,
    teamWalk,
    eceRenderedHtml: eceSnippet,
    faqs,
  }

  await fs.writeFile(path.join(OUT_DIR, 'live-inventory.json'), JSON.stringify(inventory, null, 2))
  console.log('INVENTORY_OK', inventory.totalEventsRendered, inventory.countsByFilter, 'chips:', chipCount, 'faqs:', faqs.length)
} finally {
  await browser.close()
}
