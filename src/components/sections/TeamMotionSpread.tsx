import type { KeyboardEvent } from 'react'
import { Phone, Spotlight } from 'lucide-react'
import type { TeamPerson, TeamSection } from '@/data/types'

type Member = TeamPerson & { id: number }
type SpreadProps = {
  section: TeamSection
  selected: number
  onSelect: (id: number) => void
}

function initials(name: string | null) {
  if (!name) return '–'
  const words = name.replace(/^(Sri|Mr|Mrs|Ms|Dr)\.?\s+/i, '').split(/\s+/)
  return words.slice(0, 2).map(word => word[0]).join('').toUpperCase()
}

function Call({ member }: { member: Member }) {
  const number = member.phone.replace(/\D/g, '').slice(-10)
  if (!number) return null
  return (
    <a className="team-call" href={`tel:+91${number}`} aria-label={`Call ${member.name} at +91 ${number}`}>
      <Phone aria-hidden size={15} /> +91 {number}
    </a>
  )
}

function Name({ member }: { member: Member }) {
  return <strong className="team-name">{member.name ?? 'To be announced'}</strong>
}

function Credit({ member }: { member: Member }) {
  return (
    <span className="team-credit">
      <span className="team-role">{member.role}</span>
      <Name member={member} />
      {member.sub && <span className="team-sub">{member.sub}</span>}
    </span>
  )
}

// A decorative second impression of the name. The source of truth for
// assistive tech, search and selection remains the corresponding roster row.
function Stage({ member }: { member: Member }) {
  return (
    <div className="team-stage" aria-hidden>
      <div className="team-rig">
        <span>NNRG</span>
        <span>Tech Fest 2027</span>
      </div>
      <div className="team-beams" key={`beam-${member.id}`} />
      <div className="team-scene" key={member.id}>
        <div className="team-monogram">{initials(member.name)}</div>
        <div className="team-billing">
          <span>{member.role}</span>
          <strong data-name={member.name ?? 'To be announced'} />
          {member.sub && <small>{member.sub}</small>}
        </div>
      </div>
      <div className="team-auditorium" />
    </div>
  )
}

export function TeamMotionSpread({ section, selected, onSelect }: SpreadProps) {
  const members: Member[] = []
  const pages = [section.left, section.right].map(page =>
    page.groups.map(group => ({
      heading: group.h,
      people: group.people.map(person => {
        const member = { ...person, id: members.length }
        members.push(member)
        return member
      }),
    })),
  )
  const current = members[selected] ?? members[0]
  const hasNames = members.some(member => member.name)

  function move(e: KeyboardEvent<HTMLButtonElement>, id: number) {
    const keys = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const named = members.filter(member => member.name)
    const offset = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1
    const step = named.findIndex(member => member.id === id) + offset
    const target = e.key === 'Home' ? 0 : e.key === 'End' ? named.length - 1 : (step + named.length) % named.length
    const next = named[target].id
    onSelect(next)
    document.getElementById(`team-member-${next}`)?.focus()
  }

  function entry(member: Member) {
    const active = current.id === member.id
    return (
      <button
        type="button" id={`team-member-${member.id}`}
        disabled={!member.name} aria-current={active && !!member.name ? 'true' : undefined}
        onClick={() => onSelect(member.id)}
        onKeyDown={e => move(e, member.id)}
      >
        <span className="team-pin" aria-hidden>
          {active ? <Spotlight size={18} /> : initials(member.name)}
        </span>
        <Credit member={member} />
      </button>
    )
  }

  function renderPage(groups: typeof pages[number], side: number) {
    return (
      <div key={side} className="team-page">
        {groups.map(({ heading, people }) => (
          <div key={heading} className="team-group">
            <h4>{heading}</h4>
            <ul>
              {people.map(member => (
                <li data-team-card="" key={member.id}>
                  {entry(member)}
                  <Call member={member} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="team-caption">
        <h3>{section.left.title}</h3>
        <span>{section.left.sub}</span>
        {hasNames && <p>Select a name for the spotlight</p>}
      </div>
      <div className="team-spread" key={section.key}>
        <Stage member={current} />
        {pages.map(renderPage)}
      </div>
    </>
  )
}
