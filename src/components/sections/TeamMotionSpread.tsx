import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { Pause, Phone, Play, Spotlight } from 'lucide-react'
import type { TeamPerson, TeamSection } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { useMotionEnabled } from '@/state/motion'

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

// The cross-fade keeps the previous name on stage while the next one glides in.
const FADE_MS = 700
const AUTO_MS = 2500
const HOLD_MS = 5000

function Scene({ member, ghost, phase }: { member: Member; ghost?: boolean; phase?: 'in' | 'out' }) {
  const name = member.name ?? 'To be announced'
  return (
    <div className={`team-scene${phase ? ` is-${phase}` : ''}`}>
      <div className="team-monogram">{initials(member.name)}</div>
      <div className={ghost ? 'team-ghost' : 'team-billing'}>
        <span>{member.role}</span>
        <strong data-name={name} />
        {member.sub && <small>{member.sub}</small>}
      </div>
    </div>
  )
}

// A decorative second impression of the name. The source of truth for
// assistive tech, search and selection remains the corresponding roster row.
function Stage({ member, motion, ref }: { member: Member; motion: boolean; ref: Ref<HTMLDivElement> }) {
  const [trail, setTrail] = useState<{ now: Member; out: Member | null }>({ now: member, out: null })
  if (trail.now.id !== member.id) setTrail({ now: member, out: motion ? trail.now : null })
  const leaving = trail.out
  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => setTrail(state => ({ ...state, out: null })), FADE_MS + 40)
    return () => window.clearTimeout(timer)
  }, [leaving, member.id])
  return (
    <div ref={ref} className="team-stage" aria-hidden>
      <div className="team-rig">
        <span>NNRG</span>
        <span>Tech Fest 2027</span>
      </div>
      <div className="team-beams" />
      <div className="team-scenes">
        {leaving && <Scene key={`out-${leaving.id}`} member={leaving} ghost phase="out" />}
        <Scene key={member.id} member={member} phase={leaving ? 'in' : undefined} />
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
  const named = members.filter(member => member.name)
  const current = named.find(member => member.id === selected) ?? named[0] ?? members[0]
  const stage = useRef<HTMLDivElement>(null)
  const hydrated = useHydrated()
  const motion = useMotionEnabled()
  const rotatable = hydrated && motion && named.length > 1 && typeof IntersectionObserver !== 'undefined'
  const spread = useRef<HTMLDivElement>(null)
  const glide = useRef<HTMLDivElement>(null)
  const placed = useRef('')
  const [paused, setPaused] = useState(false)
  const [pointer, setPointer] = useState(false)
  const [keyboard, setKeyboard] = useState(false)
  const [choice, setChoice] = useState<{ group: string; id: number } | null>(null)
  const [visible, setVisible] = useState(false)
  const manual = choice?.group === section.key && choice.id === current.id ? choice : null

  function choose(member: Member) {
    setChoice({ group: section.key, id: member.id })
    onSelect(member.id)
  }

  const advance = useEffectEvent(() => {
    const index = named.indexOf(current)
    setChoice(null)
    onSelect(named[(index + 1) % named.length].id)
  })

  // One highlight travels between rows. Geometry is read only when the selection or
  // the layout changes; the browser animates the transform.
  const place = useEffectEvent((animate: boolean) => {
    const root = spread.current
    const mark = glide.current
    const row = document.getElementById(`team-member-${current.id}`)?.closest('li')
    if (!root || !mark || !row || !current.name) {
      if (mark) mark.style.opacity = '0'
      return
    }
    let x = 0
    let y = 0
    let node: HTMLElement | null = row
    while (node && node !== root) {
      x += node.offsetLeft
      y += node.offsetTop
      node = node.offsetParent as HTMLElement | null
    }
    if (!node) {
      const box = row.getBoundingClientRect()
      const base = root.getBoundingClientRect()
      x = box.left - base.left
      y = box.top - base.top
    }
    if (!animate) mark.style.transition = 'none'
    mark.style.width = `${row.offsetWidth}px`
    mark.style.height = `${row.offsetHeight}px`
    mark.style.transform = `translate3d(${x}px, ${y}px, 0)`
    mark.style.opacity = '1'
    if (!animate) {
      void mark.offsetWidth
      mark.style.transition = ''
    }
  })
  useLayoutEffect(() => {
    const token = `${section.key}`
    place(placed.current === token && motion)
    placed.current = token
    spread.current?.setAttribute('data-glide', '')
  }, [current.id, section.key, motion])
  useEffect(() => {
    const root = spread.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => place(false))
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  // Observe the stage itself: the roster can remain in view long after it scrolls away.
  useEffect(() => {
    const target = stage.current
    if (!target || !rotatable) return
    let inView = false
    const update = () => setVisible(inView && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= 0.35
      update()
    }, { threshold: 0.35, rootMargin: '-64px 0px 0px' })
    observer.observe(target)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [rotatable])

  // Always give a fresh reading interval after a pause, even for a repeated tap.
  const playing = rotatable && visible && !paused && !pointer && !keyboard
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => advance(), manual ? HOLD_MS : AUTO_MS)
    return () => window.clearTimeout(timer)
  }, [playing, section.key, current.id, manual])

  function move(e: KeyboardEvent<HTMLButtonElement>, id: number) {
    setKeyboard(true)
    const keys = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const offset = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1
    const step = named.findIndex(member => member.id === id) + offset
    const target = e.key === 'Home' ? 0 : e.key === 'End' ? named.length - 1 : (step + named.length) % named.length
    const next = named[target]
    choose(next)
    document.getElementById(`team-member-${next.id}`)?.focus()
  }

  function entry(member: Member) {
    const active = current.id === member.id
    return (
      <button
        type="button" id={`team-member-${member.id}`}
        disabled={!member.name} aria-current={active && !!member.name ? 'true' : undefined}
        onClick={() => choose(member)}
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
        {named.length > 0 && (
          <p>
            Select a name for the spotlight
            {rotatable && (
              <button
                className="team-rotation"
                type="button"
                aria-label={paused ? 'Play spotlight' : 'Pause spotlight'}
                onClick={() => {
                  setChoice(null)
                  setPaused(!paused)
                }}
              >
                {paused ? <Play aria-hidden size={15} /> : <Pause aria-hidden size={15} />}
                {paused ? 'Play' : 'Pause'}
              </button>
            )}
          </p>
        )}
      </div>
      <span className="sr-only" role="status">
        {manual && `Spotlight on ${current.name}`}
      </span>
      <div
        className="team-spread"
        ref={spread}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setPointer(true) }}
        onPointerDown={() => {
          setPointer(true)
          setKeyboard(false)
        }}
        onPointerUp={event => { if (event.pointerType !== 'mouse') setPointer(false) }}
        onPointerLeave={() => setPointer(false)}
        onPointerCancel={() => setPointer(false)}
        onFocus={event => setKeyboard(event.target.matches(':focus-visible'))}
        onBlur={() => setKeyboard(false)}
      >
        <div className="team-glide" ref={glide} aria-hidden />
        <Stage ref={stage} member={current} motion={motion} />
        {pages.map(renderPage)}
      </div>
    </>
  )
}
