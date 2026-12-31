import {
  lazy,
  memo,
  Suspense,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Link, useLocation } from 'react-router'
import {
  Bookmark,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  Info,
  Users,
} from 'lucide-react'
import { EventPoster } from '@/components/ui/EventPoster'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import type { FestEvent } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { useInteractionMotionEnabled } from '@/state/motion'
import { startRegisterRedirect } from '@/state/registerRedirect'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { useCardGlass } from './useCardGlass'

const GlassLayer = lazy(() =>
  import('@/components/liquid-glass/glass-layer').then((module) => ({ default: module.GlassLayer })),
)

interface DeckProps {
  title: string
  events: readonly FestEvent[]
}

interface DragState {
  pointerId: number
  startX: number
  startY: number
  startTime: number
  moving: boolean
}

/** Shortest circular distance from the active card, in the range [-n/2, n/2]. */
function circularOffset(index: number, active: number, count: number) {
  let diff = index - active
  if (diff > count / 2) diff -= count
  if (diff < -count / 2) diff += count
  return diff
}

function pageSizeFor(count: number) {
  return count <= 9 ? 1 : Math.ceil(count / 7)
}

const pad = (value: number) => String(value).padStart(2, '0')

// Enabling the bookmark after hydration should only update the button.
function EventBookmark({
  event,
  saved,
  onToggle,
}: {
  event: FestEvent
  saved: boolean
  onToggle: () => void
}) {
  const hydrated = useHydrated()
  return (
    <button
      type="button"
      disabled={!hydrated}
      className="ev-bookmark"
      aria-label={saved ? `Remove ${event.name} from saved` : `Save ${event.name}`}
      aria-pressed={saved}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <Bookmark aria-hidden className="size-[18px]" fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}

export const EventDeck = memo(function EventDeck({ title, events }: DeckProps) {
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<DragState | null>(null)
  const suppressClickUntil = useRef(0)
  const [selection, setSelection] = useState({ index: 0, previous: 0 })
  const location = useLocation()
  const { ids } = useSaved()
  const hydrated = useHydrated()
  const motion = useInteractionMotionEnabled()
  const rawId = useId()
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '')

  const count = events.length
  const current = Math.min(selection.index, Math.max(0, count - 1))
  const previous = Math.min(selection.previous, Math.max(0, count - 1))
  const dealing = motion && count > 1
  const glassId = useCardGlass(root, `${events[current]?.id ?? ''}:${current}`)
  const pageSize = pageSizeFor(count)
  const pageCount = Math.max(1, Math.ceil(count / pageSize))
  const activePage = Math.min(pageCount - 1, Math.floor(current / pageSize))
  const activeEvent = events[current]

  function select(getIndex: (index: number) => number) {
    if (count < 2) return
    setSelection((before) => {
      const previous = Math.min(before.index, count - 1)
      const index = ((getIndex(previous) % count) + count) % count
      return index === previous ? before : { index, previous }
    })
  }

  function jump(index: number) {
    select(() => index)
  }

  function go(delta: number) {
    select((index) => index + delta)
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    suppressClickUntil.current = 0
    if (count < 2 || !e.isPrimary || e.button !== 0) return
    if ((e.target as Element | null)?.closest('button')) return
    drag.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      moving: false,
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state || state.pointerId !== e.pointerId) return
    const dx = e.clientX - state.startX
    const dy = e.clientY - state.startY
    if (!state.moving) {
      if (Math.hypot(dx, dy) < 7) return
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.current = null
        return
      }
      state.moving = true
      if (dealing) e.currentTarget.setAttribute('data-ev-dragging', '')
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Very fast flicks can deliver pointermove after the pointer is already gone.
      }
    }
    if (dealing) {
      e.currentTarget.style.setProperty('--ev-drag-x', `${dx}px`)
    }
  }

  function finishPointer(e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) {
    const state = drag.current
    if (!state || state.pointerId !== e.pointerId) return
    drag.current = null
    e.currentTarget.removeAttribute('data-ev-dragging')
    e.currentTarget.style.removeProperty('--ev-drag-x')
    if (cancelled || !state.moving) return
    const dx = e.clientX - state.startX
    const dy = e.clientY - state.startY
    const elapsed = Math.max(1, performance.now() - state.startTime)
    const horizontal = Math.abs(dx) > Math.abs(dy) * 1.15
    const flick = Math.abs(dx) >= 20 && Math.abs(dx / elapsed) >= 0.5
    const commit = horizontal && (Math.abs(dx) >= 46 || flick)
    // A drag should never turn into a poster/link click on release.
    suppressClickUntil.current = performance.now() + 280
    if (commit) go(dx < 0 ? 1 : -1)
  }

  function onStageClickCapture(e: ReactMouseEvent<HTMLDivElement>) {
    if (performance.now() >= suppressClickUntil.current) return
    suppressClickUntil.current = 0
    e.preventDefault()
    e.stopPropagation()
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (count < 2) return
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault()
        go(-1)
        break
      case 'ArrowRight':
        e.preventDefault()
        go(1)
        break
      case 'Home':
        e.preventDefault()
        jump(0)
        break
      case 'End':
        e.preventDefault()
        jump(count - 1)
        break
      default:
        return
    }
    // The outgoing card becomes inert. Keep focus on the carousel when navigating from it.
    e.currentTarget.focus({ preventScroll: true })
  }

  const railGradient = `ev-rail-gradient-${uid}`
  const railPath = 'M0 20 Q600 174 1200 20 M0 420 Q600 266 1200 420'

  return (
    <div
      ref={root}
      className="event-deck"
      data-deck-ready={hydrated ? '' : undefined}
      data-dealing={dealing ? 'true' : undefined}
      data-stack={dealing ? 'true' : undefined}
    >
      <div className="deck-head">
        {count > 1 && <p className="ev-deck-meta">Swipe, drag or use arrow keys</p>}
        <p className="ev-counter" aria-hidden="true">
          <span className="ev-counter-now">{pad(count ? current + 1 : 0)}</span>
          <span className="ev-counter-sep">/</span>
          <span className="ev-counter-total">{pad(count)}</span>
        </p>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {activeEvent ? `Event ${current + 1} of ${count}: ${activeEvent.name}` : ''}
      </p>

      {/* The ARIA carousel region is a composite widget: it owns arrow-key and pointer gestures. */}
      {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
      <div
        className="ev-stage"
        role="region"
        aria-roledescription="carousel"
        aria-label={title}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) finishPointer(e, true)
        }}
        onClickCapture={onStageClickCapture}
      >
        <svg
          className="ev-arcs"
          viewBox="0 0 1200 440"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id={railGradient}>
              <stop offset="0" stopColor="var(--ev-arc-edge)" stopOpacity="0" />
              <stop offset=".23" stopColor="var(--ev-arc-edge)" stopOpacity=".65" />
              <stop offset=".5" stopColor="var(--ev-arc-core)" />
              <stop offset=".77" stopColor="var(--ev-arc-edge)" stopOpacity=".65" />
              <stop offset="1" stopColor="var(--ev-arc-edge)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g fill="none" stroke={`url(#${railGradient})`}>
            <path d={railPath} strokeWidth="1.5" />
            <path d={railPath} strokeWidth="7" opacity=".13" />
          </g>
        </svg>
        <ul className="ev-rail" aria-label="Browse events">
          {events.map((ev, i) => {
            const dept = DEPARTMENT_BY_ID[ev.dept]
            const saved = ids.includes(ev.id)
            const diff = circularOffset(i, current, count)
            const previousDiff = circularOffset(i, previous, count)
            const crossesRail = diff * previousDiff < 0 && Math.abs(diff) < 4
            const depth = Math.min(Math.abs(diff), 4)
            const side = diff === 0 ? 'center' : diff < 0 ? 'left' : 'right'
            const isActive = diff === 0
            const glass = isActive && ev.id === glassId
            const details = { to: `/events/${ev.id}`, state: { background: location } }
            const meta = [
              ev.fee ? { key: 'fee', icon: IndianRupee, value: ev.fee } : null,
              ev.team ? { key: 'team', icon: Users, value: ev.team } : null,
              ev.date ? { key: 'date', icon: CalendarDays, value: ev.date } : null,
            ].filter((item): item is { key: string; icon: typeof IndianRupee; value: string } => item !== null)
            const style = {
              zIndex: 20 - depth,
            } as CSSProperties

            return (
              // Inactive slides are inert pointer targets; keyboard users drive the carousel via arrows, dots and keys.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={ev.id}
                className="ev-slide"
                data-deck-card={ev.id}
                data-ev-depth={depth}
                data-ev-side={side}
                data-ev-active={isActive ? 'true' : undefined}
                data-ev-wrap={crossesRail ? '' : undefined}
                aria-hidden={hydrated && !isActive ? true : undefined}
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}: ${ev.name}`}
                style={style}
                onClick={() => {
                  if (!isActive) jump(i)
                }}
              >
                <span className="ev-halo" aria-hidden="true" />
                <article
                  className="event-card ev-card"
                  inert={hydrated && !isActive}
                  onDragStart={(e) => e.preventDefault()}
                >
                  <div className="ev-media">
                    <Link
                      {...details}
                      className="event-poster ev-poster"
                      draggable={false}
                      aria-label={`View ${ev.name} poster and details`}
                    >
                      <EventPoster
                        event={ev}
                        eager={isActive && location.pathname !== '/'}
                        nearOnly={location.pathname === '/'}
                      />
                    </Link>
                    <EventBookmark
                      event={ev}
                      saved={saved}
                      onToggle={() =>
                        notifyBookmark(ev.name, toggleSavedEvent(ev.id), ev.id)
                      }
                    />
                  </div>

                  <div className="event-copy ev-copy">
                    <h4 className="ev-title">
                      <Link {...details}>{ev.name}</Link>
                    </h4>
                    <p className="ev-dept-name">{dept.fullName}</p>

                    <ul className="ev-meta">
                      {meta.length ? (
                        meta.map((row) => {
                          const Icon = row.icon
                          return (
                            <li key={row.key}>
                              <Icon aria-hidden className="ev-meta-icon" />
                              <span>{row.value}</span>
                            </li>
                          )
                        })
                      ) : (
                        <li>
                          <Info aria-hidden className="ev-meta-icon" />
                          <span>Details on registration form</span>
                        </li>
                      )}
                    </ul>

                    <div className="event-actions">
                      <Link {...details} data-glass-host={glass ? '' : undefined}>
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
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
                            return
                          e.preventDefault()
                          startRegisterRedirect(ev, e.currentTarget)
                        }}
                      >
                        {glass && (
                          <Suspense fallback={null}>
                            <GlassLayer
                              material="tinted"
                              surface="hybrid"
                              swell={false}
                              pull={false}
                            />
                          </Suspense>
                        )}
                        Register
                      </a>
                    </div>
                  </div>
                </article>
                <span className="ev-dim" aria-hidden="true" />
              </li>
            )
          })}
        </ul>
      </div>
      {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}

      {count > 1 && (
        <div className="ev-rail-foot">
          <button
            type="button"
            className="ev-nav ev-nav-prev"
            aria-label="Previous event"
            onClick={() => go(-1)}
          >
            <ChevronLeft aria-hidden />
          </button>
          <div className="ev-dots" role="group" aria-label="Event pages">
            {Array.from({ length: pageCount }, (_, page) => {
              const start = page * pageSize
              const end = Math.min(count, start + pageSize)
              const label =
                pageSize === 1
                  ? `Show event ${start + 1} of ${count}: ${events[start]?.name ?? ''}`
                  : `Show events ${start + 1} to ${end} of ${count}`
              return (
                <button
                  key={page}
                  type="button"
                  className="ev-dot"
                  aria-label={label}
                  aria-current={page === activePage ? 'true' : undefined}
                  onClick={() => jump(Math.min(count - 1, start))}
                >
                  <span className="ev-dot-mark" aria-hidden="true" />
                </button>
              )
            })}
          </div>
          <button
            type="button"
            className="ev-nav ev-nav-next"
            aria-label="Next event"
            onClick={() => go(1)}
          >
            <ChevronRight aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
})
