import { EventPoster } from '@/components/ui/EventPoster'
import { lazy, memo, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowLeft, ArrowRight, ArrowDown, Bookmark } from 'lucide-react'
import { ButtonGroup, ButtonGroupItem, ButtonGroupSeparator } from '@/components/ui/ButtonGroup'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import type { FestEvent } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { getMotionEnabled, useMotionEnabled } from '@/state/motion'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { mountDeal } from './deal'
import { useCardGlass } from './useCardGlass'

const GlassLayer = lazy(() =>
  import('@/components/liquid-glass/glass-layer').then(module => ({ default: module.GlassLayer })),
)

interface DeckProps {
  title: string
  events: readonly FestEvent[]
  filtered: boolean
}

// Enabling the bookmark after hydration should only update the button.
function EventBookmark({ event, saved }: { event: FestEvent; saved: boolean }) {
  const hydrated = useHydrated()
  return (
    <button
      type="button"
      disabled={!hydrated}
      aria-label={saved ? `Remove ${event.name} from saved` : `Save ${event.name}`}
      aria-pressed={saved}
      onClick={() => notifyBookmark(event.name, toggleSavedEvent(event.id), event.id)}
    >
      <Bookmark aria-hidden className="size-5" fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}

export const EventDeck = memo(function EventDeck({ title, events, filtered }: DeckProps) {
  const root = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const location = useLocation()
  const { ids } = useSaved()
  const motion = useMotionEnabled()
  const dealing = motion && !filtered && events.length > 1
  const cards = [...events.slice(index), ...events.slice(0, index)]
  const glassId = useCardGlass(root, cards[0]?.id)
  const turn = (delta: number) => setIndex((i) => (i + delta + events.length) % events.length)
  const drag = useRef<{ x: number; y: number; time: number; el: HTMLElement; toss: boolean } | null>(null)
  const suppressClick = useRef(false)

  useLayoutEffect(() => {
    const deck = root.current
    if (!deck) return
    // The SSR snapshot initially assumes motion. Never briefly mount a camera
    // or a stack when the device selected static mode before hydration.
    const cleanup = dealing && getMotionEnabled() ? mountDeal(deck) : undefined
    deck.dataset.deckReady = ''
    return () => {
      delete deck.dataset.deckReady
      cleanup?.()
    }
  }, [dealing, events.length, index])

  function finishDrag(commit: boolean) {
    const gesture = drag.current
    drag.current = null
    if (!gesture) return
    const { el } = gesture
    const from = el.style.transform
    el.style.transform = ''
    if (!from || !dealing) return
    if (commit) {
      const direction = el.dataset.direction === 'next' ? 1 : -1
      turn(direction)
      const next =
        direction === 1 ? el.parentElement?.nextElementSibling : el.closest('ul')?.lastElementChild
      next
        ?.querySelector('article')
        ?.animate(
          [
            { transform: `translateX(${direction * 18}px) rotate(${direction * 3}deg) scale(.97)` },
            { transform: 'none' },
          ],
          { duration: 240, easing: 'cubic-bezier(0.23,1,0.32,1)' },
        )
      return
    }
    el.animate(
      [{ transform: from }, { transform: 'translateY(2px)', offset: 0.76 }, { transform: 'none' }],
      { duration: 290, easing: 'cubic-bezier(0.23,1,0.32,1)' },
    )
  }

  return (
    <div ref={root} className="event-deck">
      <h3 className="deck-title">{title}</h3>
      {dealing && (
        <div className="deck-pager">
          <ButtonGroup aria-label="Browse event stack">
            <ButtonGroupItem aria-label="Previous event" onClick={() => turn(-1)}>
              <ArrowLeft />
            </ButtonGroupItem>
            <ButtonGroupSeparator />
            <ButtonGroupItem aria-label="Next event" onClick={() => turn(1)}>
              <ArrowRight />
            </ButtonGroupItem>
          </ButtonGroup>
          <span aria-live="polite">
            {index + 1} / {events.length}
          </span>
        </div>
      )}
      {dealing && (
        <span className="deck-cue" aria-hidden="true">
          <ArrowDown size={15} /> Scroll to see all {events.length} events
        </span>
      )}
      <ul className="deck-grid" aria-label={`${title} events`}>
        {cards.map((ev, i) => {
          const dept = DEPARTMENT_BY_ID[ev.dept]
          const saved = ids.includes(ev.id)
          const glass = ev.id === glassId
          const details = { to: `/events/${ev.id}`, state: { background: location } }
          return (
            <li key={ev.id} data-deck-card={ev.id}>
              <article
                className="event-card"
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  suppressClick.current = false
                  if (
                    i ||
                    !dealing ||
                    !e.isPrimary ||
                    e.button !== 0 ||
                    root.current?.dataset.stack !== 'true' ||
                    (e.target as Element).closest('button')
                  )
                    return
                  drag.current = {
                    x: e.clientX,
                    y: e.clientY,
                    time: e.timeStamp,
                    el: e.currentTarget,
                    toss: !!(e.target as Element).closest('.toss-handle'),
                  }
                }}
                onPointerMove={(e) => {
                  const g = drag.current
                  if (!g || !e.buttons || g.el !== e.currentTarget) return
                  const dx = e.clientX - g.x
                  const dy = e.clientY - g.y
                  if (Math.abs(dx) + Math.abs(dy) < 8) return
                  if (!g.toss && Math.abs(dy) > Math.abs(dx) && !suppressClick.current) return
                  suppressClick.current = true
                  g.el.setPointerCapture(e.pointerId)
                  g.el.style.transform = g.toss
                    ? `translateY(${Math.max(-70, Math.min(0, dy * 0.62))}px)`
                    : `translateX(${dx * 0.62}px) rotate(${dx * 0.04}deg)`
                }}
                onPointerUp={(e) => {
                  const g = drag.current
                  if (!g || g.el !== e.currentTarget) return
                  const dx = e.clientX - g.x
                  g.el.dataset.direction = dx < 0 ? 'next' : 'prev'
                  const speed = Math.abs(dx) / Math.max(1, e.timeStamp - g.time)
                  finishDrag(
                    !g.toss &&
                      suppressClick.current &&
                      (Math.abs(dx) > 65 || (speed > 0.55 && Math.abs(dx) > 24)),
                  )
                }}
                onPointerCancel={() => finishDrag(false)}
                onClickCapture={(e) => {
                  if (suppressClick.current && e.detail) {
                    e.preventDefault()
                    e.stopPropagation()
                    suppressClick.current = false
                  }
                }}
              >
                <Link
                  {...details}
                  className="event-poster"
                  tabIndex={-1}
                  aria-label={`View ${ev.name} poster and details`}
                >
                  <EventPoster event={ev} eager={i === 0 && location.pathname !== '/'} nearOnly={location.pathname === '/'} />
                </Link>
                <div className="event-copy">
                  <div className="event-meta">
                    <span>{dept.name}</span>
                    {dealing && i === 0 && <span className="toss-handle" aria-hidden />}
                    <EventBookmark event={ev} saved={saved} />
                  </div>
                  <h4>
                    <Link {...details}>{ev.name}</Link>
                  </h4>
                  <p>
                    {[ev.fee, ev.team, ev.date].filter(Boolean).join(' · ') ||
                      'Details on registration form'}
                  </p>
                  <div className="event-actions">
                    <Link {...details} data-glass-host={glass ? '' : undefined}>
                      {glass && <Suspense fallback={null}><GlassLayer material="clear" surface="hybrid" backdrop=".event-card" /></Suspense>}
                      Details
                    </Link>
                    <a href={ev.registerUrl} target="_blank" rel="noopener noreferrer" data-glass-host={glass ? '' : undefined}>
                      {glass && <Suspense fallback={null}><GlassLayer material="tinted" surface="hybrid" /></Suspense>}
                      Register
                    </a>
                  </div>
                </div>
              </article>
            </li>
          )
        })}
      </ul>
    </div>
  )
})
