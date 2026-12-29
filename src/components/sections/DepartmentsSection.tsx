import { Link, useLocation } from 'react-router'
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark } from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Button } from '@/components/ui/Button'
import { PreviewCard } from '@/components/ui/PreviewCard'
import { DEPARTMENT_BY_ID, DEPARTMENTS } from '@/data/departments'
import { EVENTS, FEATURED_EVENT_ID, getEventById, posterUrl } from '@/data/events'
import { useMotionEnabled } from '@/state/motion'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

export function DepartmentsSection() {
  const location = useLocation()
  const motionOn = useMotionEnabled()
  const { ids: savedIds } = useSaved()
  const featured = getEventById(FEATURED_EVENT_ID)
  const featuredDept = featured ? DEPARTMENT_BY_ID[featured.dept] : undefined
  const isFeaturedSaved = featured ? savedIds.includes(featured.id) : false

  return (
    <section
      id="departments"
      aria-labelledby="depts-heading"
      className="nnrg-gallery-bg relative overflow-hidden px-4 py-20 sm:px-6 md:py-24 lg:px-8"
    >
      {/* Subtle architectural perspective lines for the abstract glass gallery */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E5DDDF] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-24 mx-auto hidden h-[420px] max-w-[1400px] border-x border-[#E5DDDF]/45 lg:block"
      />

      <div className="relative mx-auto max-w-[1280px]">
        {/* Mobile featured event card (moved out of hero so driveway stays clear on phones) */}
        {featured && featuredDept && (
          <div className="mb-10 md:hidden">
            <PreviewCard surface="frosted" className="p-3.5">
              <div className="flex items-stretch gap-3.5">
                <Link
                  to={`/events/${featured.id}`}
                  state={{ background: location }}
                  className="block h-[78px] w-[78px] shrink-0 overflow-hidden rounded-xl bg-[#110E12]"
                >
                  <img
                    src={posterUrl(featured.poster, 240)}
                    alt={`${featured.name} poster`}
                    width={78}
                    height={78}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-[#A6192E] uppercase">
                      Featured · {featuredDept.fullName}
                    </p>
                    <Link
                      to={`/events/${featured.id}`}
                      state={{ background: location }}
                      className="mt-0.5 block truncate text-base font-bold text-[#171417]"
                    >
                      {featured.name}
                    </Link>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const saved = toggleSavedEvent(featured.id)
                        notifyBookmark(featured.name, saved, featured.id)
                      }}
                      aria-pressed={isFeaturedSaved}
                      className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium',
                        isFeaturedSaved
                          ? 'border-[#A6192E]/40 bg-[#F7E9EC] text-[#A6192E]'
                          : 'border-[#171417]/15 bg-white text-[#171417]',
                      )}
                    >
                      <Bookmark
                        aria-hidden="true"
                        className={cn('size-3.5', isFeaturedSaved && 'fill-current')}
                      />
                      <span>{isFeaturedSaved ? 'Saved' : 'Save'}</span>
                    </button>
                    <Link
                      to={`/events/${featured.id}`}
                      state={{ background: location }}
                      aria-label={`Open ${featured.name} details`}
                      className="inline-flex size-9 items-center justify-center rounded-full bg-[#171417] text-white"
                    >
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </PreviewCard>
          </div>
        )}

        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">
              Six departments
            </p>
            <h2
              id="depts-heading"
              className="mt-2 text-[clamp(30px,4vw,52px)] leading-[1.06] font-bold tracking-[-0.025em] text-[#171417]"
            >
              One fest. Six decks.
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#625960]">
              Step inside any department to flip through its live event deck, save favourites, or
              jump straight to the searchable catalogue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              size="lg"
              tone="cherry"
              icon={<ArrowRight className="size-4" />}
              iconPosition="end"
            >
              <Link to="/events">All 31 Events</Link>
            </Button>
            <Button asChild size="lg" icon={<Bookmark className="size-4" />}>
              <Link to="/saved">Saved ({savedIds.length})</Link>
            </Button>
          </div>
        </div>

        {/* 3x2 Desktop (subtle row depth), 2x3 Mobile */}
        <div
          className="mt-10 grid grid-cols-2 gap-3.5 sm:gap-5 md:mt-12 md:grid-cols-3 md:gap-6"
          style={{ perspective: '1200px' }}
        >
          {DEPARTMENTS.map((dept, index) => {
            const count = EVENTS.filter((e) => e.dept === dept.id).length
            const rowLift = index < 3 ? 'md:translate-y-0' : 'md:translate-y-2'
            return (
              <Link
                key={dept.id}
                to={`/departments/${dept.id}`}
                viewTransition={motionOn}
                style={{
                  viewTransitionName: `dept-tile-${dept.id}`,
                }}
                className={cn(
                  'group relative flex min-h-[168px] flex-col justify-between rounded-[24px] border border-[#E5DDDF] bg-white/92 p-4 shadow-[0_6px_24px_rgba(17,14,18,0.04)] transition-all duration-200 hover:-translate-y-1.5 hover:border-[#A6192E]/45 hover:shadow-[0_18px_40px_rgba(69,13,32,0.09)] focus-visible:border-[#A6192E] sm:min-h-[196px] sm:p-6',
                  rowLift,
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex size-11 items-center justify-center rounded-2xl border border-[#E5DDDF] bg-[#FAF8F5] text-[#450D20] transition-colors group-hover:border-[#A6192E]/30 group-hover:bg-[#F7E9EC] group-hover:text-[#A6192E] sm:size-12">
                    <DeptIcon dept={dept.icon} className="size-5 sm:size-6" />
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F7E9EC] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#450D20]">
                    {count} {count === 1 ? 'event' : 'events'}
                  </span>
                </div>

                <div className="mt-5">
                  <h3 className="text-[17px] leading-snug font-bold tracking-tight text-[#171417] sm:text-xl">
                    {dept.fullName}
                  </h3>
                  <p className="mt-1 hidden text-sm leading-relaxed text-[#625960] sm:block">
                    {dept.description}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#A6192E] transition-transform group-hover:translate-x-0.5 sm:text-sm">
                    Open deck
                    <ArrowRight aria-hidden="true" className="size-3.5 sm:size-4" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>

        <div className="mt-10 flex justify-start">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: motionOn ? 'smooth' : 'auto' })
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E5DDDF] bg-white px-4 text-sm font-medium text-[#625960] transition-colors hover:border-[#A6192E]/35 hover:text-[#171417]"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to campus
          </a>
        </div>
      </div>
    </section>
  )
}
