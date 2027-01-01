import { expect, it } from 'vitest'
import { activeDesigns } from '@/designs'
import { previewUrl, readDesigns, releaseCommand, siteUrl } from './selection'

it('round trips each combination while keeping filters and anchors in the site', () => {
  const site = 'http://127.0.0.1:4190/?dept=hs&q=art&theme=light#departments'
  for (let events = 1; events <= 5; events++) {
    for (let team = 1; team <= 5; team++) {
      const url = previewUrl(site, { events, team }, 'light', true)
      expect(readDesigns(new URL(url).search)).toEqual({ events, team })
      expect(siteUrl(url)).toBe(site)
      expect(url).toContain('designs=1')
      expect(url).toContain('phone=1')
    }
  }
})

it('permits only a single valid digit per selection, never raw URL text in commands', () => {
  for (const invalid of ['0', '6', '01', '-1', '3.5', '1%20--deploy', '%24(bad)', '']) {
    const pair = readDesigns(`?eventsDesign=${invalid}&teamDesign=4`)
    expect(pair).toEqual({ events: activeDesigns.events, team: 4 })
    expect(releaseCommand(pair)).toBe(
      `npm run release:designs -- ${activeDesigns.events} 4 --deploy ${__PREVIEW_REVISION__}`,
    )
    expect(releaseCommand(pair, 'desktop')).toBe(
      `./deploy-designs ${activeDesigns.events} 4 ${__PREVIEW_REVISION__}`,
    )
  }
})
