import { lazy, memo, Suspense, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { Bookmark, CalendarDays, MapPin, Users } from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Button } from '@/components/ui/Button'
import { EventPoster } from '@/components/ui/EventPoster'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import type { FestEvent } from '@/data/types'
import { useHydrated, useMediaQuery } from '@/lib/glassReady'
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
  design: number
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

// Preserve the source date when the calendar layout can't split it into day and month.
function ScheduleDate({ date }: { date?: string }) {
  const parts = date?.match(/^(?:(\d+(?:–\d+)?) (\w+)|(\w+) (\d+),) (\d{4})$/)
  return (
    <div className="event-calendar">
      {parts ? (
        <>
          <span className="sr-only">{date}</span>
          <b aria-hidden>{parts[1] ?? parts[4]}</b>
          <span aria-hidden>{(parts[2] ?? parts[3]).slice(0, 3)} {parts[5]}</span>
        </>
      ) : date ?? 'See form'}
    </div>
  )
}

function eventLink(event: FestEvent, location: ReturnType<typeof useLocation>) {
  return {
    to: `/events/${event.id}`,
    state: { background: location },
    draggable: false,
    onPointerEnter: preloadEventDetail,
    onPointerDown: preloadEventDetail,
    onFocus: preloadEventDetail,
  }
}

function GalleryPreview({ event }: { event: FestEvent }) {
  const location = useLocation()
  return (
    <figure className="event-preview" id="event-preview">
      <Link
        {...eventLink(event, location)}
        className="event-poster"
        aria-label={`View ${event.name} poster and details`}
      >
        <EventPoster key={event.id} event={event} nearOnly />
      </Link>
      <figcaption>
        <strong>{event.name}</strong>
        {event.venue && <span><MapPin aria-hidden size={16} />{event.venue}</span>}
      </figcaption>
    </figure>
  )
}

interface CardProps {
  event: FestEvent
  design: number
  saved: boolean
  glass: boolean
  first: boolean
  selected: boolean
  selectPreview?: (id: string) => void
}

const EventCard = memo(function EventCard({
  event, design, saved, glass, first, selected, selectPreview,
}: CardProps) {
  const location = useLocation()
  const hydrated = useHydrated()
  const dept = DEPARTMENT_BY_ID[event.dept]
  const details = eventLink(event, location)
  const eager = first && hydrated && (location.pathname !== '/' || /^#(departments|events)/.test(location.hash))
  const poster = <EventPoster event={event} eager={eager} nearOnly />
  // On phones the thumbnail itself expands. Opening another print never shifts
  // a previously opened one above the touch position.
  const [expanded, setExpanded] = useState(first)
  const previewing = selectPreview ? selected : expanded

  return (
    <li data-deck-card={event.id}>
      <article className="event-card" draggable={false}>
        {design === 3 && <ScheduleDate date={event.date} />}
        <div className="event-art">
          {design === 5 ? (
            <button
              className="event-poster"
              type="button"
              disabled={!hydrated}
              aria-label={`Preview ${event.name} poster`}
              aria-controls={selectPreview ? 'event-preview' : undefined}
              aria-pressed={selectPreview ? selected : undefined}
              aria-expanded={selectPreview ? undefined : expanded}
              onClick={() => selectPreview ? selectPreview(event.id) : setExpanded(!previewing)}
            >
              {poster}
            </button>
          ) : (
            <Link
              {...details}
              className="event-poster"
              tabIndex={-1}
              aria-label={`View ${event.name} poster and details`}
            >
              {poster}
            </Link>
          )}
          {design === 2 && (
            <span className="event-stub" aria-hidden>
              NNRG · {String(event.order + 1).padStart(2, '0')}
            </span>
          )}
        </div>
        <div className="event-byline">
          <span><DeptIcon dept={dept.icon} className="size-4" />{dept.name}</span>
          {design !== 3 && event.date && (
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
  title, events, visibleCount, onShowMore, design,
}: DeckProps) {
  const root = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLUListElement>(null)
  const firstAdded = useRef<number | null>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const [previewId, setPreviewId] = useState('')
  const wide = useMediaQuery('(min-width: 1024px)')
  const { ids } = useSaved()
  const hydrated = useHydrated()
  const cards = events.slice(0, visibleCount)
  const preview = design === 5 && wide ? cards.find((event) => event.id === previewId) ?? cards[0] : null
  const glassId = useCardGlass(root, `${design}:${cards.map((event) => event.id).join(',')}`)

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
      data-event-design={design}
      onPointerDownCapture={(e) => {
        pointer.current = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY } : null
      }}
      onPointerCancelCapture={() => { pointer.current = null }}
      onClickCapture={preventDragClick}
      onDragStart={(event) => event.preventDefault()}
    >
      <h3 className={title === 'All Events' ? 'deck-title sr-only' : 'deck-title'}>{title}</h3>
      <div className="event-spread">
        {preview && <GalleryPreview event={preview} />}
        <ul id="event-list" ref={grid} className="deck-grid" aria-label={`${title} events`}>
          {cards.map((event, index) => (
            <EventCard
              key={event.id}
              event={event}
              design={design}
              first={index === 0}
              saved={ids.includes(event.id)}
              glass={event.id === glassId}
              selected={event === preview}
              selectPreview={preview ? setPreviewId : undefined}
            />
          ))}
        </ul>
      </div>
      {visibleCount < events.length && (
        <div className="mt-8 flex justify-center">
          <Button
            plain
            size="lg"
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
