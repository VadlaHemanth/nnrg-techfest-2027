import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Check, Highlighter, IdCard, Minus, Phone, Plus, Spotlight, X } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import type { TeamPerson, TeamSection } from '@/data/types'

type Member = TeamPerson & { id: number; group: string; department: string }
type SpreadProps = {
  section: TeamSection
  design: number
  index: number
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

function Hub({ member }: { member: Member }) {
  return (
    <div className="team-hub" aria-hidden>
      <div key={member.id}>
        <span>{initials(member.name)}</span>
        <b>{member.group}</b>
        <strong data-name={member.name ?? 'To be announced'} />
        <small>{member.role}</small>
      </div>
    </div>
  )
}

function IndexEntry({ member, open, toggle }: { member: Member; open: boolean; toggle: () => void }) {
  const id = `team-credit-${member.id}`
  return (
    <>
      <button type="button" disabled={!member.name} aria-expanded={open} aria-controls={id} onClick={toggle}>
        <span className="team-role">{member.role}</span>
        <Name member={member} />
        {member.name && (open ? <Minus aria-hidden /> : <Plus aria-hidden />)}
      </button>
      <div hidden={!open} id={id} className="team-record">
        <span aria-hidden>{initials(member.name)}</span>
        <div>
          <strong>{member.sub || member.group}</strong>
          <p>{member.department} · {member.role}</p>
        </div>
      </div>
    </>
  )
}

function Badge({ member }: { member: Member }) {
  return (
    <span className="team-badge">
      <span className="team-band" aria-hidden>
        <span>NNRG</span>
        <span>Tech Fest 2027</span>
      </span>
      <span className="team-badge-mark" aria-hidden>{initials(member.name)}</span>
      <Credit member={member} />
    </span>
  )
}

function PassDialog({ member, trigger, close }: {
  member: Member
  trigger: HTMLElement
  close: () => void
}) {
  return (
    <Dialog
      open
      title={member.group}
      returnFocusTo={trigger}
      onOpenChange={open => { if (!open) close() }}
      className="team-pass-dialog"
      footer={<button type="button" className="team-close" onClick={close}><X size={16} aria-hidden /> Close</button>}
    >
      <Badge member={member} />
      <p className="team-department">{member.department}</p>
      <Call member={member} />
    </Dialog>
  )
}

const hints = [
  'Select a name for the spotlight',
  'Open a name for the full credit',
  'Mark names to keep them together',
  'Select a name to trace their role',
  'Open a pass for a closer look',
]

export function TeamMotionSpread({ section, design, index, selected, onSelect }: SpreadProps) {
  const [marks, setMarks] = useState<Member[]>([])
  const [showMarks, setShowMarks] = useState(false)
  const marksToggle = useRef<HTMLButtonElement>(null)
  const [pass, setPass] = useState<{ member: Member; trigger: HTMLElement } | null>(null)

  const members: Member[] = []
  const pages = [section.left, section.right].map(page =>
    page.groups.map(group => ({
      heading: group.h,
      people: group.people.map(person => {
        const member = { ...person, id: members.length, group: group.h, department: page.title }
        members.push(member)
        return member
      }),
    })),
  )
  const current = members[selected] ?? members[0]
  const hasNames = members.some(member => member.name)
  const isPath = design === 4
  const isProgramme = design === 3

  function toggleMark(member: Member) {
    const same = (mark: Member) => mark.department === member.department && mark.id === member.id
    setMarks(list => list.some(same) ? list.filter(mark => !same(mark)) : [...list, member])
  }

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
    if (design === 2) {
      const expanded = selected === member.id
      return (
        <IndexEntry member={member} open={expanded || !member.name} toggle={() => onSelect(expanded ? -1 : member.id)} />
      )
    }
    if (isProgramme) {
      const marked = marks.some(mark => mark.department === member.department && mark.id === member.id)
      return (
        <button
          type="button" role="checkbox" aria-checked={marked} disabled={!member.name}
          onClick={() => toggleMark(member)}
        >
          <Credit member={member} />
          {member.name && (marked ? <Check aria-hidden /> : <Highlighter aria-hidden />)}
        </button>
      )
    }
    if (design === 5) {
      return (
        <button
          type="button" disabled={!member.name} aria-haspopup="dialog"
          onClick={e => setPass({ member, trigger: e.currentTarget })}
        >
          <Badge member={member} />
          {member.name && <IdCard size={19} aria-hidden />}
        </button>
      )
    }
    return (
      <button
        type="button" id={`team-member-${member.id}`}
        disabled={!member.name} aria-current={active && !!member.name ? 'true' : undefined}
        onClick={() => onSelect(member.id)}
        onKeyDown={e => move(e, member.id)}
      >
        <span className="team-pin" aria-hidden>
          {!isPath && (active ? <Spotlight size={18} /> : initials(member.name))}
        </span>
        <Credit member={member} />
      </button>
    )
  }

  function renderPage(groups: typeof pages[number], side: number): ReactNode {
    const active = groups.some(group => group.people.includes(current))
    return (
      <div key={side} className="team-page" data-active={active && hasNames || undefined}>
        {isProgramme && (
          <div className="team-folio">
            <span>{side ? 'Tech Fest 2027' : 'NNRG'}</span>
            <span>{String(index * 2 + side + 1).padStart(2, '0')}</span>
          </div>
        )}
        {groups.map(({ heading, people }) => (
          <div key={heading} className="team-group">
            <h4>{heading}</h4>
            <ul>
              {people.map(member => (
                <li data-team-card="" key={member.id} data-vacant={!member.name || undefined}>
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
        {hasNames && <p>{hints[design - 1]}</p>}
        {isProgramme && (
          <button type="button" ref={marksToggle} aria-expanded={showMarks} onClick={() => setShowMarks(!showMarks)}>
            <Highlighter size={16} aria-hidden /> Marked ({marks.length})
          </button>
        )}
      </div>
      {isProgramme && showMarks && (
        <div className="team-marks">
          {marks.length === 0 && <p>Select a name below to mark it.</p>}
          {marks.map(mark => (
            <div key={`${mark.department}-${mark.id}`}>
              <span>{mark.department} · {mark.role}</span>
              <Name member={mark} />
              <Call member={mark} />
              <button
                type="button"
                aria-label={`Unmark ${mark.name}`}
                onClick={event => {
                  const row = event.currentTarget.parentElement
                  const sibling = row?.nextElementSibling ?? row?.previousElementSibling
                  const target = sibling?.querySelector('button') ?? marksToggle.current
                  target?.focus()
                  toggleMark(mark)
                }}
              >
                <X size={18} aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="team-spread" key={section.key} data-team-layout={design}>
        {design === 1 && <Stage member={current} />}
        {isPath && <Hub member={current} />}
        {pages.map(renderPage)}
      </div>
      {design === 5 && pass && <PassDialog {...pass} close={() => setPass(null)} />}
    </>
  )
}
