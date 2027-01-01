import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'

test('only the local comparison build switches layouts, keeping independent selections across routes', async ({ page, isMobile }) => {
  test.setTimeout(150000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/?designs=1&eventsDesign=5&teamDesign=3#departments', { waitUntil: 'domcontentloaded' })
  const picker = page.getByRole('complementary', { name: 'Design picker' })
  if (!readdirSync('dist/assets').some(name => /^DesignPreview-.*\.js$/.test(name))) {
    const active = JSON.parse(readFileSync('designs.json', 'utf8'))
    await expect(page.locator('[data-event-design]')).toHaveAttribute('data-event-design', String(active.events))
    await expect(page.locator('#team')).toHaveAttribute('data-team-design', String(active.team))
    await expect(picker).toHaveCount(0)
    await expect(page.locator('#design-site')).toHaveCount(0)
    return
  }
  const site = page.frameLocator('#design-site')
  const eventList = site.locator('[data-event-design]')
  const teamList = site.locator('#team')
  const choose = async (section: string, n: number) => {
    const option = picker.getByRole('button', { name: new RegExp('^' + section + ' ' + n + ' ·') })
    await (isMobile ? option.tap() : option.click())
    await expect(option).toHaveAttribute('aria-pressed', 'true')
  }
  await expect(picker).toBeVisible()
  await expect(site.locator('#events-heading')).toBeInViewport()
  await expect(site.locator('#campus-loader')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('nnrg.welcome.v1'))).toBeNull()
  for (let events = 1; events <= 5; events++) {
    await choose('Events', events)
    await expect(site.locator('#events-heading')).toBeInViewport()
    await expect(site.locator('.event-card img').first()).toHaveJSProperty('naturalWidth', 800)
    for (let team = 1; team <= 5; team++) {
      await choose('Team', team)
      await expect(teamList).toHaveAttribute('data-team-design', String(team))
      await expect(eventList).toHaveAttribute('data-event-design', String(events))
      await expect(site.locator('#team-heading')).toBeInViewport()
      await expect.poll(() => teamList.evaluate(el => Math.abs(
        el.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom,
      ))).toBeLessThan(3)
      await expect(teamList.locator('.team-name').first()).toHaveText('Sri Nalla Narasimha Reddy')
      const params = new URL(page.url()).searchParams
      expect([params.get('eventsDesign'), params.get('teamDesign')]).toEqual([String(events), String(team)])
    }
  }
  await choose('Team', 2)
  if (!isMobile) await picker.getByTitle('Preview at phone width').click()
  await page.reload()
  await expect(teamList).toHaveAttribute('data-team-design', '2')
  await expect(eventList).toHaveAttribute('data-event-design', '5')
  await expect(site.locator('#team-heading')).toBeInViewport()
  if (!isMobile) await expect(page.locator('#design-site')).toHaveCSS('width', '390px')
  await picker.getByRole('button', { name: 'Hide design picker' }).click()
  await expect(picker.getByRole('group')).toHaveCount(0)
  await picker.getByRole('button', { name: 'Show design picker' }).click()
  await picker.getByText('/events', { exact: true }).click()
  await expect(site.locator('#home')).toHaveCount(0)
  await choose('Events', 3)
  await expect(eventList).toHaveAttribute('data-event-design', '3')
  await expect(page).toHaveURL(/\/events\?/)
  await picker.getByTitle('Get release command').click()
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  await expect(picker.locator('dialog div code')).toHaveText('./deploy-designs 3 2 ' + revision)
  await picker.getByText('Other release options').click()
  await expect(picker.locator('details code')).toHaveText('npm run release:designs -- 3 2 --deploy ' + revision)
  await expect(picker.locator('dialog a,dialog form')).toHaveCount(0)
  await picker.getByRole('button', { name: 'Close', exact: true }).click()
  await choose('Team', 1)
  await expect(site.locator('#team-heading')).toBeInViewport()
  expect(errors).toEqual([])
})
