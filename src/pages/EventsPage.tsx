import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowUpRight, Bookmark, Compass, Layers, RotateCcw } from 'lucide-react'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { SelectField } from '@/components/ui/SelectField'
import { Tabs } from '@/components/ui/Tabs'
import { DEPARTMENT_BY_ID, DEPARTMENTS } from '@/data/departments'
import { EVENTS, posterUrl } from '@/data/events'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

export function EventsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { ids: savedIds } = useSaved()
  const [resetKey, setResetKey] = useState(0)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const activeDept = searchParams.get('dept') || 'all'
  const query = searchParams.get('q') || ''
  const view = searchParams.get('view') === 'saved' ? 'saved' : 'all'

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(updates)) {
      if (!v || (k === 'dept' && v === 'all') || (k === 'view' && v === 'all')) {
        next.delete(k)
      } else {
        next.set(k, v)
      }
    }
    setSearchParams(next, { replace: true })
  }

  const handleQueryChange = (q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      updateParams({ q: q.trim() || null })
    }, 120)
  }

  const clearFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setResetKey((k) => k + 1)
    setSearchParams({}, { replace: true })
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return EVENTS.filter((ev) => {
      if (view === 'saved' && !savedIds.includes(ev.id)) return false
      if (activeDept !== 'all' && ev.dept !== activeDept) return false
      if (q) {
        const d = DEPARTMENT_BY_ID[ev.dept]
        const hay = `${ev.name} ${d.name} ${d.fullName} ${ev.fee ?? ''} ${ev.team ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [activeDept, query, view, savedIds])

  const searchLayers = useMemo(
    () => [
      {
        value: 'events',
        label: 'Events',
        icon: <Compass className="size-4" />,
        items: EVENTS.map((ev) => ({
          value: ev.id,
          label: ev.name,
          description: DEPARTMENT_BY_ID[ev.dept].fullName,
          keywords: [DEPARTMENT_BY_ID[ev.dept].name, ev.fee ?? '', ev.team ?? ''].filter(Boolean),
        })),
      },
      {
        value: 'departments',
        label: 'Departments',
        icon: <Layers className="size-4" />,
        items: DEPARTMENTS.map((d) => ({
          value: d.id,
          label: d.fullName,
          description: `${EVENTS.filter((e) => e.dept === d.id).length} events`,
          keywords: [d.name],
        })),
      },
    ],
    [],
  )

  const deptOptions = useMemo(
    () => [
      { value: 'all', label: 'All departments (31)' },
      ...DEPARTMENTS.map((d) => ({
        value: d.id,
        label: `${d.name} — ${d.fullName} (${EVENTS.filter((e) => e.dept === d.id).length})`,
      })),
    ],
    [],
  )

  const hasFilters = activeDept !== 'all' || query.trim() !== '' || view === 'saved'

  return (
    <div className="min-h-screen bg-[#FAF8F5] pt-[76px]">
      <main id="main" className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">
            Choose your challenge
          </p>
          <h1 className="mt-2 text-[clamp(32px,4.5vw,52px)] leading-[1.06] font-bold tracking-[-0.025em] text-[#171417]">
            All Events
          </h1>
          <p className="mt-2.5 text-base leading-relaxed text-[#625960]">
            Filter by department, search by event name, save your shortlist, and open the official
            registration form when ready.
          </p>
        </div>

        {/* Control bar: consistent 48px row, >=8px between glass controls */}
        <div className="mt-8 flex flex-col gap-3 rounded-3xl border border-[#E5DDDF] bg-white/85 p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <SearchField
              label="Search events and departments"
              placeholder="Search 31 events…"
              layers={searchLayers}
              initialQuery={query}
              resetKey={resetKey}
              onQueryChange={handleQueryChange}
              onAction={(item, layer) => {
                if (layer === 'departments') {
                  updateParams({ dept: item.value })
                } else {
                  navigate(`/events/${item.value}`, { state: { background: location } })
                }
              }}
              className="w-full sm:max-w-[320px]"
            />

            <SelectField
              label="Filter by department"
              options={deptOptions}
              value={activeDept}
              onValueChange={(val) => updateParams({ dept: val })}
              className="w-full sm:w-[248px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              aria-label="Catalogue view"
              size="lg"
              value={view}
              onValueChange={(val) => updateParams({ view: val })}
              options={[
                { value: 'all', label: 'All' },
                { value: 'saved', label: `Saved (${savedIds.length})` },
              ]}
            />
            {hasFilters && (
              <Button
                size="lg"
                onClick={clearFilters}
                icon={<RotateCcw className="size-4" />}
              >
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {/* Result count live region */}
        <div className="mt-5 flex items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm font-medium text-[#625960]">
            Showing <strong className="font-semibold text-[#171417] tabular-nums">{filtered.length}</strong>{' '}
            {filtered.length === 1 ? 'event' : 'events'}
            {activeDept !== 'all' ? ` in ${DEPARTMENT_BY_ID[activeDept as keyof typeof DEPARTMENT_BY_ID]?.fullName ?? activeDept}` : ''}
            {query.trim() ? ` matching “${query.trim()}”` : ''}
          </p>
        </div>

        {/* Plain semantic HTML event grid (zero WebGL canvases on catalogue cards) */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#E5DDDF] bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-[#171417]">No matching events</h2>
            <p className="mt-2 text-sm text-[#625960]">
              {view === 'saved' && savedIds.length === 0
                ? 'You have not saved any events yet. Switch to All to browse all 31 events.'
                : 'Try clearing your search query or choosing All departments.'}
            </p>
            <div className="mt-5 flex justify-center">
              <Button size="lg" tone="cherry" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          </div>
        ) : (
          <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((ev) => {
              const dept = DEPARTMENT_BY_ID[ev.dept]
              const saved = savedIds.includes(ev.id)
              return (
                <li
                  key={ev.id}
                  className="group flex flex-col overflow-hidden rounded-[24px] border border-[#E5DDDF] bg-white shadow-[0_4px_20px_rgba(17,14,18,0.035)] transition-all duration-200 hover:-translate-y-1 hover:border-[#A6192E]/40 hover:shadow-[0_14px_34px_rgba(69,13,32,0.08)]"
                >
                  <Link
                    to={`/events/${ev.id}`}
                    state={{ background: location }}
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-[#110E12]"
                  >
                    <img
                      src={posterUrl(ev.poster, 480)}
                      alt={`${ev.name}, ${dept.fullName} poster`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center rounded-full bg-[#F7E9EC] px-2.5 py-0.5 text-xs font-semibold text-[#450D20]">
                          {dept.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = toggleSavedEvent(ev.id)
                            notifyBookmark(ev.name, next, ev.id)
                          }}
                          aria-label={saved ? `Remove ${ev.name} from saved` : `Save ${ev.name}`}
                          aria-pressed={saved}
                          className={cn(
                            'inline-flex size-10 cursor-pointer items-center justify-center rounded-full border transition-colors',
                            saved
                              ? 'border-[#A6192E]/40 bg-[#F7E9EC] text-[#A6192E]'
                              : 'border-[#E5DDDF] bg-[#FAF8F5] text-[#625960] hover:border-[#A6192E]/35 hover:text-[#171417]',
                          )}
                        >
                          <Bookmark
                            aria-hidden="true"
                            className={cn('size-4', saved && 'fill-current')}
                          />
                        </button>
                      </div>

                      <h2 className="mt-2.5 text-lg leading-snug font-bold text-[#171417]">
                        <Link
                          to={`/events/${ev.id}`}
                          state={{ background: location }}
                          className="hover:text-[#A6192E]"
                        >
                          {ev.name}
                        </Link>
                      </h2>

                      {(ev.fee || ev.team || ev.date) && (
                        <p className="mt-1.5 text-xs font-medium text-[#625960]">
                          {[ev.fee, ev.team, ev.date].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-[#E5DDDF]/70 pt-4">
                      <Link
                        to={`/events/${ev.id}`}
                        state={{ background: location }}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[#E5DDDF] bg-[#FAF8F5] px-4 text-sm font-medium text-[#171417] transition-colors hover:border-[#A6192E]/35 hover:bg-[#F7E9EC]"
                      >
                        Details
                      </Link>
                      <a
                        href={ev.registerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-full bg-[#A6192E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#8e1427]"
                      >
                        Register
                        <ArrowUpRight aria-hidden="true" className="size-4" />
                      </a>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  )
}
