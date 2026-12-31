import { EventPoster } from '@/components/ui/EventPoster'
import { lazy, memo, Suspense, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowLeft, ArrowRight, Bookmark } from 'lucide-react'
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
  const pointerOrigin = useRef<{ x: number; y: number } | null>(null)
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
  const viewTimeline = hydrated ? supportsViewTimeline() : true
  const needsFallbackDeal = Boolean(dealing && hydrated && !viewTimeline)
  const useMotionFallback = Boolean(needsFallbackDeal && motionKit)
  const glassKey = `${cards[0]?.id ?? ''}:${useMotionFallback ? 1 : 0}:${cycle.seq}`
  const glassId = useCardGlass(root, glassKey)

  const turn = (delta: number) =>
    setCycle((c) => ({
      index: (c.index + delta + events.length) % events.length,
      dir: delta,
      seq: c.seq + 1,
    }))

  // Pre-warm Event Details modal ahead of click when deck nears view, and only
  // load MotionFallbackCard on browsers lacking CSS animation-timeline: view().
  useEffect(() => {
    let cancelled = false
    let timer = 0
    let started = false
    const startWarm = () => {
      if (cancelled || started) return
      started = true
      window.clearTimeout(timer)
      preloadEventDetail()
      if (needsFallbackDeal && getMotionEnabled() && !motionKit) {
        loadMotionDeck().then(
          (mod) => {
            if (!cancelled) setMotionKit(mod)
          },
          () => {},
        )
      }
    }
    const el = root.current
    if (location.pathname !== '/' || !el || typeof IntersectionObserver === 'undefined') {
      startWarm()
      return () => {
        cancelled = true
      }
    }
    const onIntent = () => startWarm()
    el.addEventListener('pointerdown', onIntent, { passive: true, once: true })
    el.addEventListener('touchstart', onIntent, { passive: true, once: true })
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          timer = window.setTimeout(startWarm, 180)
        }
      },
      { rootMargin: '160px 0px' },
    )
    io.observe(el)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      el.removeEventListener('pointerdown', onIntent)
      el.removeEventListener('touchstart', onIntent)
      io.disconnect()
    }
  }, [needsFallbackDeal, motionKit, location.pathname])

  const firstCardTurnClass =
    dealing && cycle.seq > 0
      ? cycle.dir > 0
        ? 'event-card nnrg-card-turn-next'
        : 'event-card nnrg-card-turn-prev'
      : 'event-card'

  const onCardPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) {
      pointerOrigin.current = null
      return
    }
    pointerOrigin.current = { x: e.clientX, y: e.clientY }
  }

  const onCardClickCapture = (e: MouseEvent<HTMLElement>) => {
    const start = pointerOrigin.current
    pointerOrigin.current = null
    if (!start || e.detail === 0) return
    const target = e.target as Element | null
    if (!target?.closest('a.event-poster, h4 a')) return
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return (
    <div
      ref={root}
      className="event-deck"
      data-deck-ready={hydrated ? '' : undefined}
      data-dealing={dealing ? 'true' : undefined}
    >
      <div className="deck-head">
        <div className="deck-heading-group">
          <h3 className="deck-title">{title}</h3>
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
          const eagerPoster = i === 0 && location.pathname !== '/'

          const cardInner = (
            <>
              <Link
                {...details}
                className="event-poster"
                draggable={false}
                tabIndex={-1}
                onPointerEnter={preloadEventDetail}
                aria-label={`View ${ev.name} poster and details`}
              >
                <EventPoster event={ev} eager={eagerPoster} nearOnly={!eagerPoster} />
              </Link>
              <div className="event-copy">
                <div className="event-meta">
                  <span>{dept.name}</span>
                  <EventBookmark event={ev} saved={saved} />
                </div>
                <h4>
                  <Link {...details} draggable={false} onPointerEnter={preloadEventDetail} onFocus={preloadEventDetail}>
                    {ev.name}
                  </Link>
                </h4>
                <p>
                  {[ev.fee, ev.team, ev.date].filter(Boolean).join(' · ') ||
                    'Details on registration form'}
                </p>
                <div className="event-actions">
                  <Link
                    {...details}
                    draggable={false}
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
                    draggable={false}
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

          if (i > 0 && useMotionFallback && motionKit) {
            const { MotionFallbackCard } = motionKit
            return (
              <MotionFallbackCard key={ev.id} cardId={ev.id} index={i} zIndex={zIndex}>
                <article
                  className="event-card"
                  draggable={false}
                  onPointerDown={onCardPointerDown}
                  onPointerCancel={() => { pointerOrigin.current = null }}
                  onClickCapture={onCardClickCapture}
                  onDragStart={(e) => e.preventDefault()}
                >
                  {cardInner}
                </article>
              </MotionFallbackCard>
            )
          }

          return (
            <li key={ev.id} data-deck-card={ev.id} style={{ zIndex }}>
              <article
                key={i === 0 ? `${ev.id}-${cycle.seq}` : ev.id}
                className={i === 0 ? firstCardTurnClass : 'event-card'}
                draggable={false}
                onPointerDown={onCardPointerDown}
                onPointerCancel={() => { pointerOrigin.current = null }}
                onClickCapture={onCardClickCapture}
                onDragStart={(e) => e.preventDefault()}
              >
                {cardInner}
              </article>
            </li>
          )
        })}
      </ul>
    </div>
  )
})
