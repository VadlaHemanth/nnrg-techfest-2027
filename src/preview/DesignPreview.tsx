import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import {
  Check, ChevronDown, ChevronUp, Copy, Link2, Monitor, Moon, Smartphone, SquareTerminal, Sun, X,
} from 'lucide-react'
import { App } from '@/App'
import { Designs } from '@/designs'
import { toggleTheme, useTheme } from '@/state/theme'
import { previewUrl, readDesigns, releaseCommand, siteUrl } from './selection'
import './preview.css'

const options = {
  events: ['Poster Wall', 'Entry Pass', 'Programme', 'Festival Annual', 'Contact Sheet'],
  team: ['Centre Stage', 'Name Index', 'Festival Programme', 'Role Paths', 'Crew Passes'],
}

type Section = keyof typeof options

function Choices({ section, value, select }: {
  section: Section
  value: number
  select: (value: number) => void
}) {
  const label = section === 'events' ? 'Events' : 'Team'
  return (
    <div className="dp-choices" role="group" aria-label={label + ' layouts'}>
      <button className="dp-section" onClick={() => select(value)} title={'Jump to ' + label}>
        <strong>{label}</strong>
        <small aria-live="polite">{options[section][value - 1]}</small>
      </button>
      {options[section].map((name, i) => (
        <button key={name} onClick={() => select(i + 1)} aria-pressed={value === i + 1}
          title={name} aria-label={`${label} ${i + 1} · ${name}`}>
          {i + 1}
        </button>
      ))}
    </div>
  )
}

function CopyButton({ text, title, command = false }: {
  text: string
  title: string
  command?: boolean
}) {
  const [feedback, setFeedback] = useState('')
  const timer = useRef(0)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback('Copied')
    } catch {
      window.parent.prompt('Copy ' + title.toLowerCase(), text)
      return
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFeedback(''), 1800)
  }
  const Icon = feedback ? Check : command ? Copy : Link2
  return (
    <button title={title} aria-label={title} onClick={copy}>
      <Icon aria-hidden size={18} />
      <span aria-live="polite" className={command ? '' : 'sr-only'}>{feedback || title}</span>
    </button>
  )
}

// The panel lives outside the site viewport, but shares its router and theme
// via a portal. A layout switch never reloads the document or the hero.
function LiveSite() {
  const outer = window.parent
  const dock = outer.document.getElementById('design-controls')!
  const dialog = useRef<HTMLDialogElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const theme = useTheme()
  const [designs, setDesigns] = useState(() => readDesigns(outer.location.search))
  const [phone, setPhone] = useState(() => new URLSearchParams(outer.location.search).get('phone') === '1')
  const [hidden, setHidden] = useState(false)
  const standalone = location.pathname === '/events' || location.pathname.startsWith('/departments/')
  const href = previewUrl(window.location.href, designs, theme, phone)
  const desktop = releaseCommand(designs, 'desktop')
  const command = releaseCommand(designs)

  useLayoutEffect(() => {
    outer.history.replaceState(null, '', href)
    outer.document.documentElement.classList.toggle('dark', theme === 'dark')
    dock.parentElement!.classList.toggle('dp-phone', phone)
  }, [dock, href, outer, phone, theme])

  // Responsive header, hero and deferred About content can change height
  // after the router's first jump. Stop following the anchor on user input.
  useLayoutEffect(() => {
    if (location.state?.filterChange || !['#departments', '#team'].includes(location.hash)) return
    const target = document.getElementById(location.hash.slice(1))
    if (!target) return
    const cancel = new AbortController()
    const align = () => target.scrollIntoView({ behavior: 'instant' })
    const observer = new ResizeObserver(align)
    for (const section of document.querySelectorAll('main > section')) {
      if (section === target) break
      observer.observe(section)
    }
    const stop = () => {
      observer.disconnect()
      cancel.abort()
    }
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.addEventListener(type, stop, { passive: true, signal: cancel.signal })
    }
    align()
    return stop
  }, [location, phone, hidden])

  function choose(section: Section, value: number) {
    setDesigns((prev) => ({ ...prev, [section]: value }))
    const to = section === 'team' ? '/#team' : standalone ? location.pathname : '/#departments'
    jump(to)
  }

  function jump(to: string) {
    const [pathname, hash = ''] = to.split('#')
    void navigate({ pathname, hash, search: location.search }, { replace: true })
  }

  const controls = (
    <aside className="dp-bar" aria-label="Design picker">
      {!hidden && <>
        <Choices section="events" value={designs.events} select={(v) => choose('events', v)} />
        <Choices section="team" value={designs.team} select={(v) => choose('team', v)} />
      </>}
      <div className="dp-tools">
        {!hidden && <>
          <button onClick={() => jump(standalone ? '/#departments' : '/events')}>
            {standalone ? 'Home events' : '/events'}
          </button>
          <button className="dp-width" onClick={() => setPhone(!phone)} aria-pressed={phone}
            title={phone ? 'Use full width' : 'Preview at phone width'}>
            {phone ? <Monitor aria-hidden /> : <Smartphone aria-hidden />}
          </button>
          <button onClick={toggleTheme} title={theme === 'light' ? 'Use dark theme' : 'Use light theme'}>
            {theme === 'light' ? <Moon aria-hidden /> : <Sun aria-hidden />}
          </button>
          <CopyButton text={href} title="Copy preview link" />
          <button onClick={() => dialog.current?.showModal()} title="Get release command">
            <SquareTerminal aria-hidden /> <span className="dp-label">Release</span>
          </button>
        </>}
        <button onClick={() => setHidden(!hidden)} aria-expanded={!hidden}
          aria-label={hidden ? 'Show design picker' : 'Hide design picker'}>
          {hidden ? <><ChevronUp aria-hidden /> Designs · Events {designs.events} / Team {designs.team}</>
            : <><ChevronDown aria-hidden /> <span className="dp-label">Hide</span></>}
        </button>
      </div>
      <dialog ref={dialog} aria-labelledby="dp-heading">
        <button className="dp-close" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        <h2 id="dp-heading">Events {designs.events} · Team {designs.team}</h2>
        <p>Run this in the local preview checkout. The desktop dialog asks for approval
          before backing up main, updating it and publishing to nnrgtechfest.pages.dev.</p>
        <div>
          <code>{desktop}</code>
          <CopyButton text={desktop} title="Copy desktop command" command />
        </div>
        <details>
          <summary>Other release options</summary>
          <p>Run <strong>./deploy-designs</strong> to enter the numbers manually,
            or use this command to approve in the terminal.</p>
          <code>{command}</code>
          <CopyButton text={command} title="Copy terminal command" command />
        </details>
      </dialog>
    </aside>
  )

  return (
    <Designs.Provider value={designs}>
      <App />
      {createPortal(controls, dock)}
    </Designs.Provider>
  )
}

export default function DesignPreview() {
  if (window !== window.parent) return <LiveSite />
  const phone = new URLSearchParams(window.location.search).get('phone') === '1'
  return (
    <div className={phone ? 'dp-preview dp-phone' : 'dp-preview'}>
      <iframe id="design-site" title="NNRG Tech Fest website" src={siteUrl(window.location.href)} />
      <div id="design-controls" />
    </div>
  )
}
