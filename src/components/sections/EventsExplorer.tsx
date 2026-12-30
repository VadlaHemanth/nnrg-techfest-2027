import { lazy, Suspense, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Bookmark, Search, X } from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Tabs, type TabOption } from '@/components/ui/Tabs'
import { DEPARTMENTS, DEPARTMENT_BY_ID, getDepartment } from '@/data/departments'
import { EVENTS } from '@/data/events'
import type { DeptId } from '@/data/types'
import { useGlassActive, useHydrated } from '@/lib/glassReady'
import { useSaved } from '@/state/saved'
import { EventDeck } from './EventDeck'

const GlassInput = lazy(() =>
  import('@/components/liquid-glass/glass-input').then((m) => ({ default: m.GlassInput })),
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
  const [editing, setEditing] = useState(false)
  const active = useGlassActive({ deferUntilVisible: true, targetRef: ref })
  const hydrated = useHydrated()
  // The router may commit a navigation after the browser restores a controlled
  // input. Reflect each edit immediately, even during a pending navigation.
  const [draft, setDraft] = useState<string | null>(null)
  function type(value: string) {
    setDraft(value)
    change(value)
  }
  const input = {
    disabled: !hydrated,
    type: 'search',
    'aria-label': 'Search events and departments',
    placeholder: 'Search events',
    value: draft ?? query,
    autoComplete: 'off',
  }
  const fallback = (
    <div className="event-input flex h-12 items-center gap-1.5 rounded-full px-3 sm:gap-2 sm:px-4">
      <Search aria-hidden className="size-4 shrink-0" />
      <input
        {...input}
        onFocus={() => setEditing(true)}
        onBlur={() => {
          setEditing(false)
          setDraft(null)
        }}
        className="min-w-0 flex-1"
        onChange={(e) => type(e.target.value)}
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => type('')}
          className="-mr-2 grid size-10 shrink-0 place-items-center"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  )
  return (
    <div
      ref={ref}
      className="event-search"
      onPointerDownCapture={event => event.currentTarget.setAttribute('data-pointer', '')}
      onBlurCapture={event => event.currentTarget.removeAttribute('data-pointer')}
    >
      {active && !editing ? (
        <Suspense fallback={fallback}>
          <GlassInput
            {...input}
            size="lg"
            material="tinted"
            className="w-full bg-white dark:bg-[#2a1d25]"
            inputClassName="!text-base placeholder:!text-[var(--muted-foreground)]"
            start={<Search aria-hidden />}
            onValueChange={type}
            onBlur={() => setDraft(null)}
            clearLabel="Clear search"
          />
        </Suspense>
      ) : (
        fallback
      )}
    </div>
  )
}

export function EventsExplorer({ standalone = false }: { standalone?: boolean }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { deptId } = useParams()
  const { ids } = useSaved()
  const hydrated = useHydrated()
  const params = new URLSearchParams(hydrated ? location.search : '')
  const [fieldKey, resetField] = useState(0)
  const dept = getDepartment(params.get('dept') || deptId)
  const query = params.get('q') ?? ''
  const savedOnly = params.get('view') === 'saved'
  const q = query.trim().toLowerCase()
  const filtered = !dept && !savedOnly && !q ? EVENTS : EVENTS.filter((event) => {
    if (dept && dept.id !== event.dept) return false
    if (savedOnly && !ids.includes(event.id)) return false
    if (!q) return true
    const d = DEPARTMENT_BY_ID[event.dept]
    return [event.name, d.name, d.fullName, event.fee, event.team, event.date]
      .join(' ')
      .toLowerCase()
      .includes(q)
  })

  function update(values: { dept?: DeptFilter; q?: string; view?: 'saved' | 'all' }) {
    let pathname = location.pathname
    for (const [key, val] of Object.entries(values)) {
      if (key === 'dept' && deptId) {
        pathname = val === 'all' ? '/events' : `/departments/${val}`
        params.delete(key)
      } else if (!val || (key !== 'q' && val === 'all')) params.delete(key)
      else params.set(key, val)
    }
    navigate(
      { pathname, search: params.toString(), hash: standalone ? '' : '#departments' },
      { replace: true, preventScrollReset: true, state: { filterChange: true } },
    )
  }

  const Heading = standalone ? 'h1' : 'h2'
  return (
    <section id="departments" aria-labelledby="events-heading" className="events-section nnrg-gallery-bg">
      <div className="mx-auto max-w-[1240px]">
        <div className="event-controls">
          <Heading
            id="events-heading"
            className="text-[clamp(2rem,3vw,3rem)] leading-none font-bold tracking-[-0.045em]"
          >
            Events
          </Heading>
          <EventFilter key={fieldKey} query={query} change={(q) => update({ q })} />
          <button
            type="button"
            disabled={!hydrated}
            aria-label="Saved only"
            aria-pressed={savedOnly}
            onClick={() => update({ view: savedOnly ? 'all' : 'saved' })}
            className="event-saved"
          >
            <Bookmark aria-hidden className="size-4" fill={savedOnly ? 'currentColor' : 'none'} />
            <span className="hidden sm:inline">Saved only</span>
          </button>
        </div>
        <Tabs
          aria-label="Filter events by department"
          deferUntilVisible
          value={dept?.id ?? 'all'}
          options={choices}
          onValueChange={(dept) => update({ dept })}
        />
        <div className="event-results">
          <p aria-live="polite">
            Showing {filtered.length} {filtered.length === 1 ? 'event' : 'events'}
          </p>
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
        {filtered.length ? (
          <EventDeck
            key={`${dept?.id}:${q}:${savedOnly}`}
            events={filtered}
            title={dept?.fullName ?? 'All Events'}
            filtered={Boolean(q || savedOnly)}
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
    </section>
  )
}
