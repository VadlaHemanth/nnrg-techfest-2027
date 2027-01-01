import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { DEPARTMENTS } from '../src/data/departments'
import { EVENTS } from '../src/data/events'

const origin = 'https://nnrgtechfest.pages.dev'
const paths = [
  '/', '/events/',
  ...DEPARTMENTS.map(d => `/departments/${d.id}/`),
  ...EVENTS.map(e => `/events/${e.id}/`),
]

test('homepage ownership verification occurs once before and after hydration', async ({ page }) => {
  const response = await page.goto('/?fx=lite', { waitUntil: 'domcontentloaded' })
  const html = await response!.text()
  const matches = [...html.matchAll(/<meta name="google-site-verification" content="([^"]+)" \/>/g)]
  expect(matches.length).toBe(1)
  expect(html.split('</head>')[0].includes(matches[0][0])).toBe(true)
  await expect(page.locator('.event-deck')).toHaveAttribute('data-deck-ready', '')
  const verified = await page.evaluate(value => {
    const tags = document.querySelectorAll<HTMLMetaElement>('meta[name="google-site-verification"]')
    return tags.length === 1 && tags[0].parentElement === document.head && tags[0].content === value
  }, matches[0][1])
  expect(verified).toBe(true)
})

test('sitemap and SSR links reach exactly the canonical Pages URLs', async () => {
  const robots = await readFile('dist/robots.txt', 'utf8')
  expect(robots).toContain('User-agent: *\nAllow: /')
  expect(robots).toContain('Sitemap: ' + origin + '/sitemap.xml')
  const sitemap = await readFile('dist/sitemap.xml', 'utf8')
  expect([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).sort())
    .toEqual(paths.map(path => origin + path).sort())

  const reachable = new Set(['/'])
  const titles = new Set<string>()
  const descriptions = new Set<string>()
  for (const path of reachable) {
    const html = await readFile(`dist${path}index.html`, 'utf8')
    const head = html.split('</head>')[0]
    expect(head.match(/<title>/g)).toHaveLength(1)
    expect(head.match(/name="description"/g)).toHaveLength(1)
    expect(head.match(/rel="canonical"/g)).toHaveLength(1)
    expect(head.match(/name="robots"/g)).toHaveLength(1)
    expect(head).not.toContain('noindex')
    expect(head).toContain(`rel="canonical" href="${origin}${path}"`)
    expect(head).toContain(`property="og:url" content="${origin}${path}"`)
    const data = JSON.parse(head.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? '')
    expect(data.url).toBe(origin + path)
    expect(data.isPartOf.url).toBe(origin + '/')
    expect(data.isPartOf.name).toBe('NNRG Tech Fest 2027')
    expect(data.name).toBeTruthy()
    expect(data.description).toBeTruthy()
    titles.add(data.name)
    descriptions.add(data.description)
    if (path !== '/') expect(data.breadcrumb.itemListElement.at(-1).item).toBe(origin + path)
    const event = EVENTS.find(e => path === `/events/${e.id}/`)
    if (event?.date && event.venue) {
      expect(data.mainEntity).toMatchObject({
        '@type': 'Event', name: event.name, url: origin + path, location: { name: event.venue },
      })
      expect(data.mainEntity.startDate).toMatch(/^2027-\d\d-\d\d$/)
      expect(data.mainEntity.offers).toBeUndefined()
    } else {
      expect(data.mainEntity).toBeUndefined()
    }
    // Follow only anchors, without JavaScript, clicks on tabs or Show more.
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"/g)) {
      const target = href.split('#')[0]
      expect(paths, href).toContain(target)
      reachable.add(target)
    }
  }
  expect([...reachable].sort()).toEqual([...paths].sort())
  expect(titles.size).toBe(paths.length)
  expect(descriptions.size).toBe(paths.length)
})

async function expectHead(page: Page, path: string) {
  const html = await readFile(`dist${path}index.html`, 'utf8')
  const tags = 'title, meta[name="description"], meta[name="robots"], link[rel="canonical"], ' +
    'meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]'
  await expect.poll(() => page.evaluate(({ html, tags }) => {
    const read = (doc: Document) => Array.from(doc.head.querySelectorAll(tags), el => el.outerHTML)
    return JSON.stringify(read(document)) === JSON.stringify(read(new DOMParser().parseFromString(html, 'text/html')))
  }, { html, tags })).toBe(true)
}

test('client and SSR metadata match across filters, detail dialogs, Back and department navigation', async ({ page }) => {
  await page.goto('/events/?fx=lite#departments')
  await expectHead(page, '/events/')
  await page.locator('[data-deck-card="cse-pro-champs"] h4 a').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectHead(page, '/events/cse-pro-champs/')
  await page.goBack()
  await expectHead(page, '/events/')
  await page.getByRole('navigation', { name: 'Events by department' }).getByText('CSE (AI & ML)').click()
  await expectHead(page, '/departments/aiml/')
  await page.getByRole('radio', { name: /Humanities/ }).click()
  await expectHead(page, '/departments/hs/')
  await page.locator('[data-deck-card="hs-devinette"] h4 a').click()
  await expectHead(page, '/events/hs-devinette/')
})

test('Pages 404 HTML stays noindex after routing and recovers on a valid link', async ({ page }) => {
  const body = await readFile('dist/404.html', 'utf8')
  for (const path of ['/departments/unknown/', '/events/bogus/', '/no-such-page']) {
    await page.route('**' + path, route => route.fulfill({ status: 404, contentType: 'text/html', body }))
    expect((await page.goto(path))?.status()).toBe(404)
    await expect(page.locator('html')).not.toHaveAttribute('data-campus-loading', '')
    await expect(page.locator('h1')).toHaveText('Page not found')
    await expect(page).toHaveTitle(/Page not found/)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    await expect(page.locator('link[rel="canonical"], meta[property^="og:"], script[type="application/ld+json"]')).toHaveCount(0)
    await page.getByRole('link', { name: 'Pick an event' }).click()
    await expectHead(page, '/events/')
    await page.goBack()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  }
})
