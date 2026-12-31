import { EventPoster } from '@/components/ui/EventPoster'
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { Link, useLocation, type Location } from 'react-router'
import { ArrowLeft, ArrowRight, Bookmark, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ButtonGroup, ButtonGroupItem, ButtonGroupSeparator } from '@/components/ui/ButtonGroup'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import type { FestEvent } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { preloadEventDetail } from '@/lib/preloadDetails'
import { getMotionEnabled, useMotionEnabled } from '@/state/motion'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { getLoadedMotionDeck, loadMotionDeck, supportsViewTimeline } from './deal'
import { useCardGlass } from './useCardGlass'

const GlassLayer = lazy(() =>
  import('@/components/liquid-glass/glass-layer').then((module) => ({ default: module.GlassLayer })),
)

const PLACEHOLDER_GIF = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='

// Single shared card-level IntersectionObserver activating deferred cards just before visible.
const cardPending = new Map<Element, () => void>()
let cardObserver: IntersectionObserver | undefined
function watchDeckCard(node: Element, activate: () => void) {
  cardObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        cardPending.get(entry.target)?.()
        cardObserver?.unobserve(entry.target)
        cardPending.delete(entry.target)
      }
    },
    { rootMargin: '420px 0px' },
  )
  cardPending.set(node, activate)
  cardObserver.observe(node)
  return () => {
    cardPending.delete(node)
    cardObserver?.unobserve(node)
  }
}

interface DeckProps {
  title: string
  events: readonly FestEvent[]
  visibleCount: number
  onShowMore: () => void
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

interface CardItemProps {
  ev: FestEvent
  index: number
  zIndex: number
  eagerCard: boolean
  eagerPoster: boolean
  saved: boolean
  glass: boolean
  hydrated: boolean
  location: Location
  articleClass: string
  articleKey: string
  useMotionFallback: boolean
  motionKit: typeof import('./MotionDeck') | null
  onPointerDown: (e: PointerEvent<HTMLElement>) => void
  onPointerCancel: () => void
  onClickCapture: (e: MouseEvent<HTMLElement>) => void
}

const LazyDeckCard = memo(function LazyDeckCard({
  ev,
  index,
  zIndex,
  eagerCard,
  eagerPoster,
  saved,
  glass,
  hydrated,
  location,
  articleClass,
  articleKey,
  useMotionFallback,
  motionKit,
  onPointerDown,
  onPointerCancel,
  onClickCapture,
}: CardItemProps) {
  const itemRef = useRef<HTMLLIElement>(null)
  const [active, setActive] = useState(eagerCard)

  useEffect(() => {
    if (eagerCard || active) return
    const node = itemRef.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      const id = requestAnimationFrame(() => setActive(true))
      return () => cancelAnimationFrame(id)
    }
    return watchDeckCard(node, () => setActive(true))
  }, [eagerCard, active])

  const cardActive = !hydrated || eagerCard || active
  const dept = DEPARTMENT_BY_ID[ev.dept]
  const details = { to: `/events/${ev.id}`, state: { background: location } }
  const label = `${ev.name}, ${dept.fullName} poster`
  const metaText =
    [ev.fee, ev.team, ev.date].filter(Boolean).join(' · ') || 'Details on registration form'

  const cardInner = (
    <>
      <Link
        {...details}
        className="event-poster"
        draggable={false}
        tabIndex={-1}
        onPointerEnter={preloadEventDetail}
        onPointerDown={preloadEventDetail}
        aria-label={`View ${ev.name} poster and details`}
      >
        {cardActive ? (
          <EventPoster event={ev} eager={eagerPoster} nearOnly />
        ) : (
          <img
            src={PLACEHOLDER_GIF}
            alt={label}
            width={800}
            height={450}
            draggable={false}
            className="h-full w-full object-cover object-center"
          />
        )}
      </Link>
      <div className="event-copy">
        <div className="event-meta">
          <span>{dept.name}</span>
          <EventBookmark event={ev} saved={saved} />
        </div>
        <h4>
          <Link
            {...details}
            draggable={false}
            onPointerEnter={preloadEventDetail}
            onPointerDown={preloadEventDetail}
            onFocus={preloadEventDetail}
          >
            {ev.name}
          </Link>
        </h4>
        <p>{metaText}</p>
        <div className="event-actions">
          <Link
            {...details}
            draggable={false}
            onPointerEnter={preloadEventDetail}
            onPointerDown={preloadEventDetail}
            onFocus={preloadEventDetail}
            data-glass-host={cardActive && glass ? '' : undefined}
          >
            {cardActive && glass && (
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
            data-glass-host={cardActive && glass ? '' : undefined}
          >
            {cardActive && glass && (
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

  if (index > 0 && useMotionFallback && motionKit) {
    const { MotionFallbackCard } = motionKit
    return (
      <MotionFallbackCard cardId={ev.id} index={index} zIndex={zIndex}>
        <article
          className="event-card"
          draggable={false}
          onPointerDown={onPointerDown}
          onPointerCancel={onPointerCancel}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
        >
          {cardInner}
        </article>
      </MotionFallbackCard>
    )
  }

  return (
    <li
      ref={itemRef}
      data-deck-card={ev.id}
      data-card-state={cardActive ? 'active' : 'deferred'}
      style={{ zIndex }}
    >
      <article
        key={articleKey}
        className={articleClass}
        draggable={false}
        onPointerDown={onPointerDown}
        onPointerCancel={onPointerCancel}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        {cardInner}
      </article>
    </li>
  )
})

export const EventDeck = memo(function EventDeck({
  title, events, visibleCount, onShowMore, filtered,
}: DeckProps) {
  const root = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLUListElement>(null)
  const firstAdded = useRef<number | null>(null)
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
  // Rotate through the whole result set without mounting the rest of the deck.
  const cards = Array.from({ length: visibleCount }, (_, i) => events[(cycle.index + i) % events.length])
  const viewTimeline = hydrated ? supportsViewTimeline() : true
  const needsFallbackDeal = Boolean(dealing && hydrated && !viewTimeline)
  const useMotionFallback = Boolean(needsFallbackDeal && motionKit)
  const glassKey = `${cards[0]?.id ?? ''}:${useMotionFallback ? 1 : 0}:${cycle.seq}:${visibleCount}`
  const glassId = useCardGlass(root, glassKey)

  const turn = (delta: number) =>
    setCycle((c) => ({
      index: (c.index + delta + events.length) % events.length,
      dir: delta,
      seq: c.seq + 1,
    }))

  useLayoutEffect(() => {
    if (firstAdded.current === null) return
    const first = gridRef.current?.children[firstAdded.current]
    firstAdded.current = null
    first?.querySelector<HTMLElement>('h4 a')?.focus({ preventScroll: true })
    first?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [visibleCount])

  // Keep deferred offscreen cards' intrinsic height pixel-locked to the first card
  // so content-visibility: auto introduces zero layout shift or height drift.
  useEffect(() => {
    const grid = gridRef.current
    const first = grid?.firstElementChild as HTMLElement | null
    if (!grid || !first || typeof ResizeObserver === 'undefined') return
    const sync = () => {
      const h = first.getBoundingClientRect().height
      if (h > 100) grid.style.setProperty('--card-h', `${h.toFixed(2)}px`)
    }
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(first)
    return () => ro.disconnect()
  }, [visibleCount, cycle.index])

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

  const onCardPointerCancel = () => {
    pointerOrigin.current = null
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

      <ul id="event-list" ref={gridRef} className="deck-grid" aria-label={`${title} events`}>
        {cards.map((ev, i) => {
          return (
            <LazyDeckCard
              key={ev.id}
              ev={ev}
              index={i}
              zIndex={cards.length - i}
              eagerCard={i < 6}
              eagerPoster={hydrated && i === 0 && (location.pathname !== '/' || location.hash === '#departments' || location.hash === '#events')}
              saved={ids.includes(ev.id)}
              glass={ev.id === glassId}
              hydrated={hydrated}
              location={location}
              articleClass={i === 0 ? firstCardTurnClass : 'event-card'}
              articleKey={i === 0 ? `${ev.id}-${cycle.seq}` : ev.id}
              useMotionFallback={useMotionFallback}
              motionKit={motionKit}
              onPointerDown={onCardPointerDown}
              onPointerCancel={onCardPointerCancel}
              onClickCapture={onCardClickCapture}
            />
          )
        })}
      </ul>
      {visibleCount < events.length && (
        <div className="mt-8 flex justify-center">
          <Button
            plain
            size="lg"
            disabled={!hydrated}
            aria-controls="event-list"
            icon={<ChevronDown className="size-4" />}
            iconPosition="end"
            onClick={() => {
              firstAdded.current = visibleCount
              onShowMore()
            }}
          >
            Show more
          </Button>
        </div>
      )}
    </div>
  )
})
