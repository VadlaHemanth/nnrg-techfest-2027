import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'

import { chromiumLaunchOptions } from './browser-launch.mjs'

const INV_PATH = path.resolve('docs/source/live-inventory.json')
const OUT_DIR = path.resolve('docs/source/events')
await fs.mkdir(OUT_DIR, { recursive: true })

const inv = JSON.parse(await fs.readFile(INV_PATH, 'utf8'))
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const deptMap = {
  'AI & ML': 'aiml',
  DS: 'ds',
  CSE: 'cse',
  ECE: 'ece',
  Civil: 'civil',
  'H&S': 'hs',
}

const targets = inv.events.map((ev) => ({
  id: `${deptMap[ev.deptLabel]}-${slug(ev.name)}`,
  dept: deptMap[ev.deptLabel],
  name: ev.name,
  url: ev.href,
}))

const browser = await chromium.launch(chromiumLaunchOptions())
const summary = []
const started = Date.now()

try {
  // Process 4 at a time, hard cap 12 minutes
  const batchSize = 4
  for (let i = 0; i < targets.length; i += batchSize) {
    if (Date.now() - started > 12 * 60 * 1000) {
      console.log('TIME_CAP_REACHED at', i)
      break
    }
    const batch = targets.slice(i, i + batchSize)
    await Promise.all(
      batch.map(async (t) => {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
        const page = await ctx.newPage()
        try {
          const resp = await page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 25000 })
          await page.waitForTimeout(1800)
          const text = await page.evaluate(() => (document.body?.innerText || '').trim())
          const title = await page.title()
          const status = resp?.status() ?? 0
          await fs.writeFile(
            path.join(OUT_DIR, `${t.id}.txt`),
            `URL: ${t.url}\nSTATUS: ${status}\nTITLE: ${title}\n\n${text}\n`,
          )
          await page.screenshot({ path: path.join(OUT_DIR, `${t.id}.png`), fullPage: false })
          summary.push({ id: t.id, status, title, url: t.url, chars: text.length })
        } catch (err) {
          const msg = String(err?.message || err)
          await fs.writeFile(path.join(OUT_DIR, `${t.id}.txt`), `URL: ${t.url}\nERROR: ${msg}\n`)
          summary.push({ id: t.id, status: 0, error: msg, url: t.url, chars: 0 })
        } finally {
          await ctx.close()
        }
      }),
    )
    console.log(`batch ${i / batchSize + 1} done (${Math.min(i + batchSize, targets.length)}/${targets.length})`)
  }
} finally {
  await browser.close()
}

await fs.writeFile(path.resolve('docs/source/events-summary.json'), JSON.stringify(summary, null, 2))
console.log('DONE', summary.filter((s) => s.status >= 200 && s.status < 400).length, '/', targets.length)
