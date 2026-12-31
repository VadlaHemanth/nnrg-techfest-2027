import { EventPoster } from '@/components/ui/EventPoster'
import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowLeft, ArrowRight, ArrowDown, Bookmark } from 'lucide-react'
import { ButtonGroup, ButtonGroupItem, ButtonGroupSeparator } from '@/components/ui/ButtonGroup'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import type { FestEvent } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { preloadEventDetail } from '@/lib/preloadDetails'
import { getMotionEnabled, useMotionEnabled } from '@/state/motion'
import { startRegisterRedirect } from '@/state/registerRedirect'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { getLoadedMotionDeck, loadMotionDeck, supportsViewTimeline } from './deal'
import { useCardGlass } from './useCardGlass'

const GlassLayer = lazy(() =>
  import('@/components/liquid-glass/glass-layer').then((module) => ({ default: module.GlassLayer })),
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
  const [cycle, setCycle] = useState({ index: 0, dir: 0, seq: 0 })
  const [motionKit, setMotionKit] = useState<typeof import('./MotionDeck') | null>(() =>
    getLoadedMotionDeck(),
  )
  const location = useLocation()
  const { ids } = useSaved()
  const hydrated = useHydrated()
  const motion = useMotionEnabled()
  const dealing = motion && !filtered && events.length > 1
  const cards = [...events.slice(cycle.index), ...events.slice(0, cycle.index)]
  const useMotionSwipe = Boolean(dealing && hydrated && motionKit)
  const viewTimeline = hydrated ? supportsViewTimeline() : true
  const useMotionFallback = Boolean(useMotionSwipe && !viewTimeline)
  const glassKey = `${cards[0]?.id ?? ''}:${useMotionSwipe ? 1 : 0}:${useMotionFallback ? 1 : 0}:${cycle.seq}`
  const glassId = useCardGlass(root, glassKey)

  const turn = (delta: number) =>
    setCycle((c) => ({
      index: (c.index + delta + events.length) % events.length,
      dir: delta,
      seq: c.seq + 1,
    }))

  // Lazy-load motion/react only when Motion is ON and the deck is near view
  // (0 KB at hero startup and during hero zoom; loads right after arrival
  // settles or immediately on pointer/touch intent so exit scroll never hitches).
  useEffect(() => {
    if (!dealing || !getMotionEnabled() || motionKit) return
    let cancelled = false
    let timer = 0
    let started = false
    const startLoad = () => {
      if (cancelled || started) return
      started = true
      window.clearTimeout(timer)
      preloadEventDetail()
      loadMotionDeck().then(
        (mod) => {
          if (!cancelled) setMotionKit(mod)
        },
        () => {},
      )
    }
    const el = root.current
    if (location.pathname !== '/' || !el || typeof IntersectionObserver === 'undefined') {
      startLoad()
      return () => {
        cancelled = true
      }
    }
    const onIntent = () => startLoad()
    el.addEventListener('pointerdown', onIntent, { passive: true, once: true })
    el.addEventListener('touchstart', onIntent, { passive: true, once: true })
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          // Wait briefly so Explore's exit fade completes before parsing motion/react.
          timer = window.setTimeout(startLoad, 180)
        }
      },
      { rootMargin: '120px 0px' },
    )
    io.observe(el)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      el.removeEventListener('pointerdown', onIntent)
      el.removeEventListener('touchstart', onIntent)
      io.disconnect()
    }
  }, [dealing, motionKit, location.pathname])

  return (
    <div
      ref={root}
      className="event-deck"
      data-deck-ready={hydrated ? '' : undefined}
      data-dealing={dealing ? 'true' : undefined}
      data-stack={dealing ? 'true' : undefined}
    >
      <div className="deck-head">
        <div className="deck-heading-group">
          <h3 className="deck-title">{title}</h3>
          {dealing && (
            <span className="deck-cue" aria-hidden="true">
              <ArrowDown size={15} /> Swipe top card or scroll all {events.length} events
            </span>
          )}
        </div>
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
              {cycle.index + 1} / {events.length}
            </span>
          </div>
        )}
      </div>

      <ul className="deck-grid" aria-label={`${title} events`}>
        {cards.map((ev, i) => {
          const dept = DEPARTMENT_BY_ID[ev.dept]
          const saved = ids.includes(ev.id)
          const glass = ev.id === glassId
          const details = { to: `/events/${ev.id}`, state: { background: location } }
          const zIndex = cards.length - i

          const cardInner = (
            <>
              <Link
                {...details}
                className="event-poster"
                draggable={false}
                tabIndex={-1}
                aria-label={`View ${ev.name} poster and details`}
              >
                <EventPoster
                  event={ev}
                  eager={i === 0 && location.pathname !== '/'}
                  nearOnly={location.pathname === '/'}
                />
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
                  <Link
                    {...details}
                    onPointerEnter={preloadEventDetail}
                    onFocus={preloadEventDetail}
                    data-glass-host={glass ? '' : undefined}
                  >
                    {glass && (
                      <Suspense fallback={null}>
                        <GlassLayer
                          material="clear"
                          surface="hybrid"
                          swell={false}
                          pull={false}
                          backdrop=".event-card"
                        />
                      </Suspense>
                    )}
                    Details
                  </Link>
                  <a
                    href={ev.registerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-cherry"
                    data-glass-host={glass ? '' : undefined}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                      e.preventDefault()
                      startRegisterRedirect(ev, e.currentTarget)
                    }}
                  >
                    {glass && (
                      <Suspense fallback={null}>
                        <GlassLayer material="tinted" surface="hybrid" swell={false} pull={false} />
                      </Suspense>
                    )}
                    Register
                  </a>
                </div>
              </div>
            </>
          )

          if (i === 0 && useMotionSwipe && motionKit) {
            const { MotionTopCard } = motionKit
            return (
              <li key={ev.id} data-deck-card={ev.id} style={{ zIndex }}>
                <MotionTopCard key={`${ev.id}-${cycle.seq}`} turnDir={cycle.dir} onTurn={turn}>
                  {cardInner}
                </MotionTopCard>
              </li>
            )
          }

          if (i > 0 && useMotionFallback && motionKit) {
            const { MotionFallbackCard } = motionKit
            return (
              <MotionFallbackCard key={ev.id} cardId={ev.id} index={i} zIndex={zIndex}>
                <article className="event-card" onDragStart={(e) => e.preventDefault()}>
                  {cardInner}
                </article>
              </MotionFallbackCard>
            )
          }

          return (
            <li key={ev.id} data-deck-card={ev.id} style={{ zIndex }}>
              <article className="event-card" onDragStart={(e) => e.preventDefault()}>
                {cardInner}
              </article>
            </li>
          )
        })}
      </ul>
    </div>
  )
})
