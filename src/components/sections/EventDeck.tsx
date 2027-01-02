import { lazy, memo, Suspense, useLayoutEffect, useRef, type MouseEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { Bookmark, CalendarDays, Users } from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Button } from '@/components/ui/Button'
import { EventPoster } from '@/components/ui/EventPoster'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import type { FestEvent } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { preloadEventDetail } from '@/lib/preloadDetails'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { useCardGlass } from './useCardGlass'

const GlassLayer = lazy(() =>
  import('@/components/liquid-glass/glass-layer').then((module) => ({ default: module.GlassLayer })),
)

interface DeckProps {
  title: string
  events: readonly FestEvent[]
  visibleCount: number
  onShowMore: () => void
}

function ActionGlass({ tinted = false }: { tinted?: boolean }) {
  return (
    <Suspense fallback={null}>
      <GlassLayer
        material={tinted ? 'tinted' : 'clear'}
        surface="hybrid"
        swell={false}
        pull={false}
        backdrop={tinted ? undefined : '.event-card'}
      />
    </Suspense>
  )
}

function eventLink(event: FestEvent, location: ReturnType<typeof useLocation>) {
  return {
    to: `/events/${event.id}/`,
    state: { background: location },
    draggable: false,
    onPointerEnter: preloadEventDetail,
    onPointerDown: preloadEventDetail,
    onFocus: preloadEventDetail,
  }
}

interface CardProps {
  event: FestEvent
  saved: boolean
  glass: boolean
  first: boolean
}

const EventCard = memo(function EventCard({
  event, saved, glass, first,
}: CardProps) {
  const location = useLocation()
  const hydrated = useHydrated()
  const dept = DEPARTMENT_BY_ID[event.dept]
  const details = eventLink(event, location)
  // Home uses the poster's proximity observer throughout the camera handoff.
  const eager = first && hydrated && location.pathname !== '/'

  return (
    <li data-deck-card={event.id}>
      <article className="event-card" draggable={false}>
        <div className="event-art">
          <Link
            {...details}
            className="event-poster"
            tabIndex={-1}
            aria-label={`View ${event.name} poster and details`}
          >
            <EventPoster event={event} eager={eager} nearOnly />
          </Link>
          {/* A decorative ticket serial from the catalogue order, not a code. */}
          <span className="event-stub" aria-hidden="true">
            {`NNRG · ${String(event.order + 1).padStart(2, '0')}`}
          </span>
        </div>
        <div className="event-byline">
          <span><DeptIcon dept={dept.icon} className="size-4" />{dept.name}</span>
          {event.date && (
            <span><CalendarDays aria-hidden size={15} />{event.date}</span>
          )}
        </div>
        <h4><Link {...details}>{event.name}</Link></h4>
        <button
          type="button"
          className="event-bookmark"
          disabled={!hydrated}
          aria-label={saved ? `Remove ${event.name} from saved` : `Save ${event.name}`}
          aria-pressed={saved}
          onClick={() => notifyBookmark(event.name, toggleSavedEvent(event.id), event.id)}
        >
          <Bookmark aria-hidden size={20} fill={saved ? 'currentColor' : 'none'} />
        </button>
        <div className="event-facts">
          {event.fee && <span>{event.fee}</span>}
          {event.team && <span><Users aria-hidden size={16} />{event.team}</span>}
          {!event.fee && !event.team && 'Details on registration form'}
        </div>
        <div className="event-actions">
          <Link {...details} data-glass-host={glass ? '' : undefined}>
            {glass && <ActionGlass />}
            Details
          </Link>
          <a
            href={event.registerUrl}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            className="btn-cherry"
            data-glass-host={glass ? '' : undefined}
          >
            {glass && <ActionGlass tinted />}
            Register
          </a>
        </div>
      </article>
    </li>
  )
})

export const EventDeck = memo(function EventDeck({
  title, events, visibleCount, onShowMore,
}: DeckProps) {
  const root = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLUListElement>(null)
  const firstAdded = useRef<number | null>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const { ids } = useSaved()
  const hydrated = useHydrated()
  const cards = events.slice(0, visibleCount)
  const glassIds = useCardGlass(root, cards.map((event) => event.id).join(','))

  useLayoutEffect(() => {
    if (firstAdded.current === null) return
    const first = grid.current?.children[firstAdded.current]
    firstAdded.current = null
    first?.querySelector<HTMLElement>('h4 a')?.focus({ preventScroll: true })
    first?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [visibleCount])

  function preventDragClick(event: MouseEvent) {
    const start = pointer.current
    pointer.current = null
    if (!start || !event.detail || !(event.target as Element).closest('.event-poster, h4 a')) return
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  return (
    <div
      ref={root}
      className="event-deck"
      data-deck-ready={hydrated ? '' : undefined}
      onPointerDownCapture={(e) => {
        pointer.current = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY } : null
      }}
      onPointerCancelCapture={() => { pointer.current = null }}
      onClickCapture={preventDragClick}
      onDragStart={(event) => event.preventDefault()}
    >
      <h3 className={title === 'All Events' ? 'deck-title sr-only' : 'deck-title'}>{title}</h3>
      <ul id="event-list" ref={grid} className="deck-grid" aria-label={`${title} events`}>
        {cards.map((event, index) => (
          <EventCard
            key={event.id}
            event={event}
            first={index === 0}
            saved={ids.includes(event.id)}
            glass={glassIds.has(event.id)}
          />
        ))}
      </ul>
      {visibleCount < events.length && (
        <div className="mt-8 flex justify-center">
          <Button
            size="lg"
            className="event-more"
            disabled={!hydrated}
            aria-controls="event-list"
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
