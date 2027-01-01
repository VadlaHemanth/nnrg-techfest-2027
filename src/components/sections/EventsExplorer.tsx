import { lazy, Suspense, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Bookmark, Search, Trash2, X } from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogCloseButton } from '@/components/ui/Dialog'
import { Tabs, type TabOption } from '@/components/ui/Tabs'
import { DEPARTMENTS, DEPARTMENT_BY_ID, getDepartment } from '@/data/departments'
import { EVENTS } from '@/data/events'
import type { DeptId } from '@/data/types'
import { useGlassActive, useHydrated } from '@/lib/glassReady'
import { clearAllSaved, restoreSavedIds, useSaved } from '@/state/saved'
import { showToast } from '@/state/toast'
import { EventDeck } from './EventDeck'
import './events.css'

const PAGE_SIZE = 6

const GlassLayer = lazy(() =>
  import('@/components/liquid-glass/glass-layer').then((m) => ({ default: m.GlassLayer })),
)

type DeptFilter = 'all' | DeptId
const choices: TabOption<DeptFilter>[] = [
  { value: 'all', label: 'All Events' },
  ...DEPARTMENTS.map((dept) => ({
    value: dept.id,
    label: dept.name,
    'aria-label': `${dept.fullName} (${EVENTS.filter((e) => e.dept === dept.id).length} events)`,
    icon: <DeptIcon dept={dept.icon} className="size-4" />,
  })),
]

function EventFilter({ query, change }: { query: string; change: (q: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const active = useGlassActive({ deferUntilVisible: true, targetRef: ref })
  const hydrated = useHydrated()
  // The router may commit a navigation after the browser restores a controlled
  // input. Reflect each edit immediately, even during a pending navigation.
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? query
  function type(next: string) {
    setDraft(next)
    change(next)
  }
  return (
    <div
      ref={ref}
      className="event-search"
      onPointerDownCapture={(event) => event.currentTarget.setAttribute('data-pointer', '')}
      onBlurCapture={(event) => event.currentTarget.removeAttribute('data-pointer')}
    >
      <div
        data-glass-host={active ? '' : undefined}
        className="event-input relative flex h-12 w-full items-center gap-1.5 rounded-full px-3 sm:gap-2 sm:px-4"
      >
        {active && (
          <Suspense fallback={null}>
            <GlassLayer material="clear" surface="hybrid" swell={false} backdrop="section" />
          </Suspense>
        )}
        <Search aria-hidden className="relative z-1 size-4 shrink-0 text-[var(--muted-foreground)]" />
        <input
          ref={inputRef}
          disabled={!hydrated}
          type="search"
          aria-label="Search events and departments"
          placeholder="Search events"
          value={value}
          autoComplete="off"
          onBlur={() => setDraft(null)}
          className="relative z-1 h-full min-w-0 flex-1 bg-transparent text-[var(--foreground)]"
          onChange={(e) => type(e.target.value)}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              type('')
              inputRef.current?.focus({ preventScroll: true })
            }}
            className="relative z-1 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-[var(--muted-foreground)]"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>
    </div>
  )
}

interface EventsExplorerProps {
  standalone?: boolean
}

// A short department can bring About into view. Chrome then anchors the
// page to About, and the next, longer department pushes the page down.
// While the deck settles, hold the filter controls where the visitor left
// them. A wheel, touch or scroll key hands control back at once.
let releaseHold: (() => void) | null = null
function holdScrollAnchor() {
  releaseHold?.()
  const root = document.documentElement
  const controls = document.querySelector<HTMLElement>('#departments .event-controls')
  const deck = document.querySelector<HTMLElement>('#departments .event-deck')
  if (!controls || !deck) return
  const top = controls.getBoundingClientRect().top
  // The viewport scroller reads the property from body as well as the root.
  root.style.overflowAnchor = 'none'
  document.body.style.overflowAnchor = 'none'
  let quiet = 0
  const keep = () => {
    const shift = controls.getBoundingClientRect().top - top
    if (Math.abs(shift) >= 1) window.scrollBy({ top: shift, behavior: 'instant' })
    clearTimeout(quiet)
    quiet = window.setTimeout(release, 800)
  }
  const observer = new ResizeObserver(keep)
  observer.observe(deck)
  const abort = new AbortController()
  const release = () => {
    observer.disconnect()
    abort.abort()
    clearTimeout(quiet)
    root.style.removeProperty('overflow-anchor')
    document.body.style.removeProperty('overflow-anchor')
    releaseHold = null
  }
  const scrollKeys = new Set(['PageUp', 'PageDown', 'Home', 'End', ' ', 'ArrowUp', 'ArrowDown'])
  for (const type of ['wheel', 'touchmove'] as const) {
    window.addEventListener(type, release, { passive: true, signal: abort.signal })
  }
  window.addEventListener('keydown', (event) => {
    if (scrollKeys.has(event.key) && !(event.target as Element).closest?.('[role=radiogroup]')) release()
  }, { signal: abort.signal })
  quiet = window.setTimeout(release, 800)
  releaseHold = release
}

export function EventsExplorer({ standalone = false }: EventsExplorerProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { deptId } = useParams()
  const { ids } = useSaved()
  const hydrated = useHydrated()
  const [confirmClear, setConfirmClear] = useState(false)
  const [fieldKey, resetField] = useState(0)

  // Support both `/?view=saved#departments` and `/#departments?view=saved` seamlessly.
  const params = new URLSearchParams(hydrated ? location.search : '')
  if (hydrated && location.hash.includes('?')) {
    const hashParams = new URLSearchParams(location.hash.split('?')[1])
    for (const [k, v] of hashParams) {
      if (!params.has(k)) params.set(k, v)
    }
  }

  const dept = getDepartment(params.get('dept') || deptId)
  const query = params.get('q') ?? ''
  const savedOnly = params.get('view') === 'saved'
  const q = query.trim().toLowerCase()
  const filtered =
    !dept && !savedOnly && !q
      ? EVENTS
      : EVENTS.filter((event) => {
          if (dept && dept.id !== event.dept) return false
          if (savedOnly && !ids.includes(event.id)) return false
          if (!q) return true
          const d = DEPARTMENT_BY_ID[event.dept]
          return [event.name, event.code, d.name, d.fullName, event.fee, event.team, event.date]
            .join(' ')
            .toLowerCase()
            .includes(q)
        })

  // Keep expansion on this history entry so Back can restore a later card.
  // Departments and Saved stay complete. Search always scans the full catalogue.
  const limit = hydrated ? location.state?.eventLimit ?? PAGE_SIZE : PAGE_SIZE
  const visibleCount = dept || savedOnly ? filtered.length : Math.min(limit, filtered.length)

  function showMore() {
    navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      {
        replace: true,
        preventScrollReset: true,
        state: { filterChange: true, eventLimit: visibleCount + PAGE_SIZE },
      },
    )
  }

  function update(values: { dept?: DeptFilter; q?: string; view?: 'saved' | 'all' }) {
    let pathname = location.pathname
    for (const [key, val] of Object.entries(values)) {
      if (key === 'dept' && deptId) {
        pathname = val === 'all' ? '/events/' : `/departments/${val}/`
        params.delete(key)
      } else if (!val || (key !== 'q' && val === 'all')) params.delete(key)
      else params.set(key, val)
    }
    holdScrollAnchor()
    navigate(
      { pathname, search: params.toString(), hash: standalone ? '' : '#departments' },
      { replace: true, preventScrollReset: true, state: { filterChange: true } },
    )
  }

  const handleClearSaved = () => {
    const snapshot = [...ids]
    clearAllSaved()
    setConfirmClear(false)
    showToast(
      {
        title: `Cleared ${snapshot.length} saved ${snapshot.length === 1 ? 'event' : 'events'}`,
        undoLabel: 'Undo',
        onUndo: () => restoreSavedIds(snapshot),
      },
      6500,
    )
  }

  const Heading = standalone ? 'h1' : 'h2'
  return (
    <section id="departments" aria-labelledby="events-heading" className="events-section nnrg-gallery-bg">
      <div className="events-catalogue mx-auto max-w-[1240px]">
        <Heading id="events-heading">Events</Heading>
        <div className="event-controls">
          <div className="event-tabs-slot">
            <Tabs
              deferUntilVisible={!standalone}
              aria-label="Filter events by department"
              value={dept?.id ?? 'all'}
              options={choices}
              onValueChange={(dept) => update({ dept })}
            />
          </div>
          <div className="event-search-saved">
            <Button
              size="lg"
              tone={savedOnly ? 'cherry' : 'default'}
              icon={<Bookmark className="size-4" fill={savedOnly ? 'currentColor' : 'none'} />}
              disabled={!hydrated}
              aria-label={`Saved ${ids.length}`}
              aria-pressed={savedOnly}
              onClick={() => update({ view: savedOnly ? 'all' : 'saved' })}
              className="event-saved"
            >
              <span className="event-saved-label">
                {/* The accessible name ("Saved 0") matches the visible text. */}
                <span>Saved</span>{' '}
                <span className="event-saved-count tabular-nums">{ids.length}</span>
              </span>
            </Button>
            <EventFilter key={fieldKey} query={query} change={(q) => update({ q })} />
          </div>
        </div>
        <div className="event-results">
          <p aria-live="polite" aria-atomic="true">
            Showing {visibleCount < filtered.length ? `${visibleCount} of ` : ''}{filtered.length}
            {savedOnly ? ' saved ' : ' '}{filtered.length === 1 ? 'event' : 'events'}
          </p>
          <div className="event-filter-actions">
            {savedOnly && ids.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] px-3 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] sm:text-sm"
                >
                  <Trash2 aria-hidden className="size-3.5" />
                  <span>Clear saved</span>
                </button>
              </>
            )}
            {(q || savedOnly || dept) && (
              <button
                type="button"
                className="event-reset"
                onClick={() => {
                  resetField((k) => k + 1)
                  update({ dept: 'all', q: '', view: 'all' })
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
        {filtered.length ? (
          <EventDeck
            key={`${dept?.id}:${q}:${savedOnly}`}
            events={filtered}
            visibleCount={visibleCount}
            onShowMore={showMore}
            title={savedOnly ? 'Saved Events' : dept?.fullName ?? 'All Events'}
          />
        ) : (
          <div className="py-16">
            <h3 className="text-2xl font-semibold">No matching events</h3>
            <p className="mt-2 text-[var(--muted-foreground)]">
              {savedOnly && !ids.length
                ? 'Save an event to see it here.'
                : 'Try a different event name or department.'}
            </p>
          </div>
        )}
      </div>

      {confirmClear && (
        <Dialog
          open={confirmClear}
          onOpenChange={setConfirmClear}
          alert
          title="Clear all saved events?"
          description="This removes every bookmarked event from this browser profile. You can undo right after."
          footer={
            <>
              <DialogCloseButton onClick={() => setConfirmClear(false)}>Cancel</DialogCloseButton>
              <DialogCloseButton variant="solid" onClick={handleClearSaved}>
                Clear All
              </DialogCloseButton>
            </>
          }
        />
      )}
    </section>
  )
}
