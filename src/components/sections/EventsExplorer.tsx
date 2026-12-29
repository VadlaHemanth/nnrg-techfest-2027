import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowRight, ArrowUpRight, Bookmark, Compass, Layers, RotateCcw } from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Button } from '@/components/ui/Button'
import { PreviewCard } from '@/components/ui/PreviewCard'
import { SearchField } from '@/components/ui/SearchField'
import { Tabs, type TabOption } from '@/components/ui/Tabs'
import { DEPARTMENT_BY_ID, DEPARTMENTS } from '@/data/departments'
import { EVENTS, posterUrl } from '@/data/events'
import type { DeptId } from '@/data/types'
import { useMotionEnabled } from '@/state/motion'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

export interface EventsExplorerProps {
  /** Sync filter/search state to URL search params (used on standalone /events route). */
  syncUrl?: boolean
  deferGlass?: boolean
}

type DeptFilter = 'all' | DeptId

export function EventsExplorer({ syncUrl = false, deferGlass = false }: EventsExplorerProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const motionOn = useMotionEnabled()
  const [searchParams, setSearchParams] = useSearchParams()
  const { ids: savedIds } = useSaved()
  const [resetKey, setResetKey] = useState(0)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [localDept, setLocalDept] = useState<DeptFilter>(() => {
    const raw = searchParams.get('dept')
    if (raw && raw in DEPARTMENT_BY_ID) return raw as DeptId
    return 'all'
  })
  const [localQuery, setLocalQuery] = useState(() => searchParams.get('q') || '')
  const [localView, setLocalView] = useState<'all' | 'saved'>(() =>
    searchParams.get('view') === 'saved' ? 'saved' : 'all',
  )

  const activeDept: DeptFilter = syncUrl
    ? (() => {
        const raw = searchParams.get('dept')
        return raw && raw in DEPARTMENT_BY_ID ? (raw as DeptId) : 'all'
      })()
    : localDept
  const query = syncUrl ? searchParams.get('q') || '' : localQuery
  const view: 'all' | 'saved' = syncUrl
    ? searchParams.get('view') === 'saved'
      ? 'saved'
      : 'all'
    : localView

  const updateFilters = (updates: { dept?: DeptFilter; q?: string; view?: 'all' | 'saved' }) => {
    if (syncUrl) {
      const next = new URLSearchParams(searchParams)
      if (updates.dept !== undefined) {
        if (updates.dept === 'all') next.delete('dept')
        else next.set('dept', updates.dept)
      }
      if (updates.q !== undefined) {
        const trimmed = updates.q.trim()
        if (!trimmed) next.delete('q')
        else next.set('q', trimmed)
      }
      if (updates.view !== undefined) {
        if (updates.view === 'all') next.delete('view')
        else next.set('view', updates.view)
      }
      setSearchParams(next, { replace: true })
      return
    }
    if (updates.dept !== undefined) setLocalDept(updates.dept)
    if (updates.q !== undefined) setLocalQuery(updates.q)
    if (updates.view !== undefined) setLocalView(updates.view)
  }

  const handleQueryChange = (q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      updateFilters({ q })
    }, 120)
  }

  const clearFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setResetKey((k) => k + 1)
    if (syncUrl) {
      setSearchParams({}, { replace: true })
    } else {
      setLocalDept('all')
      setLocalQuery('')
      setLocalView('all')
    }
  }

  const deptCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const d of DEPARTMENTS) counts[d.id] = 0
    for (const ev of EVENTS) counts[ev.dept] = (counts[ev.dept] ?? 0) + 1
    return counts
  }, [])

  const sliderOptions: TabOption<DeptFilter>[] = useMemo(
    () => [
      {
        value: 'all',
        label: (
          <span className="inline-flex items-center gap-1.5">
            <span>All Events</span>
            <span className="rounded-full bg-[#A6192E]/18 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#450D20] dark:bg-[#FF5367]/20 dark:text-[#FFD6DC]">
              {EVENTS.length}
            </span>
          </span>
        ),
        icon: <Compass className="size-4" />,
        'aria-label': `All Events (${EVENTS.length})`,
      },
      ...DEPARTMENTS.map((d) => ({
        value: d.id,
        label: (
          <span className="inline-flex items-center gap-1.5">
            <span>{d.name}</span>
            <span className="rounded-full bg-[#171417]/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#423A40] dark:bg-white/14 dark:text-[#F2E6EA]">
              {deptCounts[d.id]}
            </span>
          </span>
        ),
        icon: <DeptIcon dept={d.icon} className="size-4" />,
        'aria-label': `${d.fullName} (${deptCounts[d.id]} events)`,
      })),
    ],
    [deptCounts],
  )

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
          description: `${deptCounts[d.id]} events`,
          keywords: [d.name],
        })),
      },
    ],
    [deptCounts],
  )

  const selectedDeptObj = activeDept !== 'all' ? DEPARTMENT_BY_ID[activeDept] : null
  const hasFilters = activeDept !== 'all' || query.trim() !== '' || view === 'saved'

  return (
    <div className="mt-8">
      {/* Official Liquid Glass Control Dock over rich Black Cherry atmospheric backdrop */}
      <div className="nnrg-glass-dock rounded-[28px] p-4 sm:p-5">
        {/* Row 1: Horizontally swipeable Liquid Glass Department Slider with subtle edge fade */}
        <div className="nnrg-scroll-fade-x overflow-x-auto no-scrollbar py-0.5">
          <Tabs
            aria-label="Filter events by department"
            size="lg"
            surface="hybrid"
            deferUntilVisible={deferGlass}
            value={activeDept}
            onValueChange={(val) => updateFilters({ dept: val })}
            options={sliderOptions}
          />
        </div>

        {/* Row 2: 48px Liquid Glass Search + All/Saved lens + Clear button */}
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchField
            label="Search events and departments"
            placeholder="Search 31 events…"
            surface="hybrid"
            deferUntilVisible={deferGlass}
            layers={searchLayers}
            initialQuery={query}
            resetKey={resetKey}
            onQueryChange={handleQueryChange}
            onAction={(item, layer) => {
              if (layer === 'departments') {
                updateFilters({ dept: item.value as DeptFilter })
              } else {
                navigate(`/events/${item.value}`, { state: { background: location } })
              }
            }}
            className="w-full sm:max-w-[360px]"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              aria-label="Catalogue view"
              size="lg"
              surface="hybrid"
              deferUntilVisible={deferGlass}
              value={view}
              onValueChange={(val) => updateFilters({ view: val })}
              options={[
                { value: 'all', label: 'All' },
                { value: 'saved', label: `Saved (${savedIds.length})` },
              ]}
            />
            {hasFilters && (
              <Button
                size="lg"
                surface="hybrid"
                onClick={clearFilters}
                icon={<RotateCcw className="size-4" />}
              >
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* When viewing All Events (unfiltered), show compact 6-dept quick jump strip */}
      {activeDept === 'all' && !query.trim() && view === 'all' && (
        <div
          aria-label="Quick access to department stacks"
          className="nnrg-scroll-fade-x mt-6 flex gap-3 overflow-x-auto no-scrollbar pb-2 lg:grid lg:grid-cols-6 lg:overflow-visible"
        >
          {DEPARTMENTS.map((dept) => {
            const count = deptCounts[dept.id]
            return (
              <div
                key={dept.id}
                className="nnrg-glass-panel flex min-w-[205px] shrink-0 flex-col justify-between rounded-[22px] p-4 transition-all duration-200 hover:-translate-y-0.5 lg:min-w-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl border border-[#E5DDDF] bg-[#FAF8F5] text-[#450D20] dark:border-white/15 dark:bg-white/10 dark:text-[#FF8C9A]">
                    <DeptIcon dept={dept.icon} className="size-5" />
                  </span>
                  <span className="inline-flex rounded-full bg-[#F7E9EC] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#450D20] dark:bg-[#A6192E]/25 dark:text-[#FFD6DC]">
                    {count}
                  </span>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => updateFilters({ dept: dept.id })}
                    className="cursor-pointer text-left text-sm font-bold text-[#171417] hover:text-[#A6192E] dark:text-[#F8F3F5] dark:hover:text-[#FF8C9A]"
                  >
                    {dept.fullName}
                  </button>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                    <Link
                      to={`/departments/${dept.id}`}
                      viewTransition={motionOn}
                      className="inline-flex items-center gap-1 font-semibold text-[#A6192E] hover:underline dark:text-[#FF8C9A]"
                    >
                      Open stack
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Spotlight Liquid Glass card when a specific department is selected */}
      {selectedDeptObj && (
        <div className="nnrg-glass-band mt-6 rounded-[26px] p-1.5 shadow-sm">
          <PreviewCard
            surface="hybrid"
            deferUntilVisible={deferGlass}
            className="rounded-[22px] p-5 sm:p-6"
          >
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-4">
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#450D20] text-white shadow-sm ring-1 ring-white/20">
                  <DeptIcon dept={selectedDeptObj.icon} className="size-6" />
                </span>
                <div>
                  <p className="text-xs font-semibold tracking-[0.12em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
                    {selectedDeptObj.name} · {deptCounts[selectedDeptObj.id]} events
                  </p>
                  <h3 className="mt-0.5 text-2xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">
                    {selectedDeptObj.fullName}
                  </h3>
                  <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#423A40] dark:text-[#D9CBD1]">
                    {selectedDeptObj.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  asChild
                  size="lg"
                  tone="cherry"
                  icon={<ArrowRight className="size-4" />}
                  iconPosition="end"
                >
                  <Link to={`/departments/${selectedDeptObj.id}`} viewTransition={motionOn}>
                    Explore Interactive Stack
                  </Link>
                </Button>
              </div>
            </div>
          </PreviewCard>
        </div>
      )}

      {/* Result count live region */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm font-medium text-[#625960] dark:text-[#C7B7BE]">
          Showing{' '}
          <strong className="font-semibold text-[#171417] tabular-nums dark:text-white">
            {filtered.length}
          </strong>{' '}
          {filtered.length === 1 ? 'event' : 'events'}
          {selectedDeptObj ? ` in ${selectedDeptObj.fullName}` : ''}
          {query.trim() ? ` matching “${query.trim()}”` : ''}
        </p>
      </div>

      {/* Uniform full-bleed 16:9 glass event cards (zero black bars, identical height per row) */}
      {filtered.length === 0 ? (
        <div className="nnrg-glass-panel mt-6 rounded-3xl p-10 text-center">
          <h3 className="text-xl font-bold text-[#171417] dark:text-[#F8F3F5]">
            No matching events
          </h3>
          <p className="mt-2 text-sm text-[#625960] dark:text-[#C7B7BE]">
            {view === 'saved' && savedIds.length === 0
              ? 'You have not saved any events yet. Switch to All to browse all 31 events.'
              : 'Try clearing your search query or choosing All Events.'}
          </p>
          <div className="mt-5 flex justify-center">
            <Button size="lg" tone="cherry" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ev) => {
            const dept = DEPARTMENT_BY_ID[ev.dept]
            const saved = savedIds.includes(ev.id)
            const metaText = [ev.fee, ev.team, ev.date].filter(Boolean).join(' · ')
            return (
              <li
                key={ev.id}
                className="nnrg-glass-panel group flex h-full flex-col overflow-hidden rounded-[24px] transition-all duration-200 hover:-translate-y-1"
              >
                <Link
                  to={`/events/${ev.id}`}
                  state={{ background: location }}
                  className="relative block aspect-video w-full shrink-0 overflow-hidden bg-[#1a0d14]"
                >
                  <img
                    src={posterUrl(ev.poster, 560)}
                    alt={`${ev.name}, ${dept.fullName} poster`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/30 to-transparent opacity-80"
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#F7E9EC] px-2.5 py-0.5 text-xs font-semibold text-[#450D20] dark:bg-[#A6192E]/28 dark:text-[#FFD6DC]">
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
                            ? 'border-[#A6192E]/45 bg-[#F7E9EC] text-[#A6192E] dark:border-[#FF5367]/50 dark:bg-[#A6192E]/35 dark:text-[#FF8C9A]'
                            : 'border-[#E5DDDF] bg-[#FAF8F5] text-[#625960] hover:border-[#A6192E]/35 hover:text-[#171417] dark:border-white/16 dark:bg-white/8 dark:text-[#D5C6CC] dark:hover:border-white/30 dark:hover:text-white',
                        )}
                      >
                        <Bookmark
                          aria-hidden="true"
                          className={cn('size-4', saved && 'fill-current')}
                        />
                      </button>
                    </div>

                    <h3 className="mt-2.5 line-clamp-2 min-h-[3.1rem] text-lg leading-snug font-bold text-[#171417] dark:text-[#F8F3F5]">
                      <Link
                        to={`/events/${ev.id}`}
                        state={{ background: location }}
                        className="hover:text-[#A6192E] dark:hover:text-[#FF8C9A]"
                      >
                        {ev.name}
                      </Link>
                    </h3>

                    <p className="mt-1 min-h-[1.2rem] truncate text-xs font-medium text-[#625960] dark:text-[#C7B7BE]">
                      {metaText || 'Details on registration form'}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#E5DDDF]/70 pt-4 dark:border-white/10">
                    <Link
                      to={`/events/${ev.id}`}
                      state={{ background: location }}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[#E5DDDF] bg-[#FAF8F5]/90 px-4 text-sm font-medium text-[#171417] transition-colors hover:border-[#A6192E]/35 hover:bg-[#F7E9EC] dark:border-white/16 dark:bg-white/10 dark:text-[#F8F3F5] dark:hover:border-white/30 dark:hover:bg-white/16"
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
    </div>
  )
}
