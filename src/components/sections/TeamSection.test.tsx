import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TEAM_SECTIONS } from '@/data/team'
import { TeamMotionSpread } from './TeamMotionSpread'
import { TeamSection } from './TeamSection'

describe.each([1, 2, 3, 4, 5])('Team design %i', design => {
  it('renders Leadership and all tabs before loading the directory', () => {
    const html = renderToStaticMarkup(<TeamSection design={design} />)
    expect(html).toContain(`data-team-layout="${design}"`)
    expect(html).toContain('Sri Nalla Narasimha Reddy')
    expect(html.match(/role="radio"/g)).toHaveLength(TEAM_SECTIONS.length)
    expect(html).not.toContain('href="tel:')
  })

  it.each(TEAM_SECTIONS)('keeps the $chip roster and call links in source order', section => {
    const html = renderToStaticMarkup(
      <TeamMotionSpread
        section={section}
        index={TEAM_SECTIONS.indexOf(section)}
        design={design}
        selected={0}
        onSelect={() => {}}
      />,
    )
    const people = [section.left, section.right].flatMap(page => page.groups.flatMap(group => group.people))
    const rows = html.split('<li data-team-card=').slice(1)
    expect(rows).toHaveLength(people.length)
    people.forEach(({ name, phone, role, sub }, i) => {
      const row = rows[i].split('</li>')[0]
      expect(row).toContain(`class="team-name">${name ?? 'To be announced'}</strong>`)
      expect(row).toContain(`class="team-role">${role}</span>`)
      if (sub) expect(row).toContain(sub.replaceAll('&', '&amp;'))
      expect(row.includes('disabled=""')).toBe(!name)
      if (phone) expect(row).toContain(`href="tel:+91${phone}"`)
      else expect(row).not.toContain('href="tel:')
    })
  })
})

it.each([undefined, 0, 1.5, 6, NaN])('defaults design %s to Centre Stage', design => {
  expect(renderToStaticMarkup(<TeamSection design={design} />)).toContain('data-team-layout="1"')
})
