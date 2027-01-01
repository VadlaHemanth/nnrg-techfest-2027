import { describe, expect, it } from 'vitest'
import { headTags, pagePath } from '@/lib/seo'

function schema(url: string) {
  const tag = headTags(pagePath(url)).find(t => t.tag === 'script')
  return JSON.parse(tag!.text!)
}

describe('production URL policy', () => {
  it.each([
    ['/?view=saved#departments', '/'],
    ['/#departments?dept=ds', '/'],
    ['/events?q=paper', '/events/'],
    ['/departments/aiml/?fx=lite', '/departments/aiml/'],
    ['/events/aiml-speak-sphere', '/events/aiml-speak-sphere/'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(pagePath(input)).toBe(expected)
    expect(schema(input).url).toBe('https://nnrgtechfest.pages.dev' + expected)
  })

  it.each(['/saved', '/404', '/404.html', '/departments/fake/', '/events/constructor',
    '/events/cse-pro-champs/extra', '/events/</script>', '/not-found'])('does not index %s', path => {
    const tags = headTags(pagePath(path))
    expect(tags.find(tag => tag.attrs?.name === 'robots')?.attrs?.content).toBe('noindex')
    expect(tags.some(tag => tag.tag === 'link' || tag.tag === 'script' || tag.attrs?.property)).toBe(false)
    expect(tags[0].text).toContain(path === '/saved' ? 'Saved Events' : 'Page not found')
  })
})

it('only gives Event dates to detail pages with a confirmed date and venue', () => {
  expect(schema('/events/cse-app-expo/').mainEntity).toMatchObject({
    startDate: '2027-01-29', endDate: '2027-01-30', location: { name: 'NNRG CSE Block' },
  })
  expect(schema('/events/aiml-speak-sphere/').mainEntity.startDate).toBe('2027-02-26')
  expect(schema('/events/aiml-battle-grounds-nnrg/').mainEntity.startDate).toBe('2027-02-14')
  for (const path of ['/', '/events/', '/events/ds-paper-presentation/', '/events/hs-devinette/']) {
    expect(schema(path).mainEntity).toBeUndefined()
  }
})
