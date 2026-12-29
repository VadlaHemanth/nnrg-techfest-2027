import { describe, expect, it } from 'vitest'
import { DEPARTMENTS } from '../departments'
import { EVENTS, FEATURED_EVENT_ID, posterUrl } from '../events'
import { FAQS } from '../faq'
import { TEAM_SECTIONS } from '../team'

describe('fest content data integrity', () => {
  it('has all 6 departments in live rendered order', () => {
    expect(DEPARTMENTS.map((d) => d.id)).toEqual(['aiml', 'ds', 'cse', 'ece', 'civil', 'hs'])
  })

  it('has exactly 31 events with baseline department counts', () => {
    expect(EVENTS).toHaveLength(31)
    const counts = Object.fromEntries(
      DEPARTMENTS.map((d) => [d.id, EVENTS.filter((e) => e.dept === d.id).length]),
    )
    expect(counts).toEqual({ cse: 8, aiml: 6, ds: 6, ece: 6, civil: 3, hs: 2 })
  })

  it('assigns unique stable department-prefixed IDs and valid HTTPS URLs', () => {
    const ids = new Set<string>()
    for (const ev of EVENTS) {
      expect(ev.id.startsWith(`${ev.dept}-`)).toBe(true)
      expect(ids.has(ev.id)).toBe(false)
      ids.add(ev.id)
      expect(ev.poster.startsWith('https://')).toBe(true)
      expect(ev.registerUrl.startsWith('https://')).toBe(true)
    }
    expect(ids.has(FEATURED_EVENT_ID)).toBe(true)
  })

  it('keeps distinct posters and registration URLs across similarly named Paper Presentation events', () => {
    const papers = EVENTS.filter((e) => e.name === 'Paper Presentation')
    expect(papers).toHaveLength(5)
    expect(new Set(papers.map((e) => e.poster)).size).toBe(5)
    expect(new Set(papers.map((e) => e.registerUrl)).size).toBe(5)
    expect(new Set(papers.map((e) => e.id)).size).toBe(5)
  })

  it('derives Cloudinary responsive poster URLs safely', () => {
    const orig = EVENTS[0].poster
    expect(posterUrl(orig, 480)).toContain('/image/upload/f_auto,q_auto,w_480/')
    expect(posterUrl('https://example.com/a.jpg', 480)).toBe('https://example.com/a.jpg')
  })

  it('preserves team sections and FAQs', () => {
    expect(TEAM_SECTIONS).toHaveLength(7)
    expect(TEAM_SECTIONS.map((s) => s.key)).toEqual([
      'leadership',
      'ds',
      'aiml',
      'ece',
      'civil',
      'hs',
      'cse',
    ])
    expect(FAQS).toHaveLength(4)
  })
})

it('ships a complete 16:9 local poster for every distinct event', async () => {
  const { default: sharp } = await import('sharp')
  for (const event of EVENTS) {
    const meta = await sharp(`public/media/posters/${event.id}.webp`).metadata()
    expect([meta.width, meta.height, meta.format], event.id).toEqual([800, 450, 'webp'])
  }
})
