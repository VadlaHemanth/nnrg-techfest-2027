import { Link, useLocation } from 'react-router'
import { ArrowDown, ArrowRight, ArrowUpRight, Bookmark, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PreviewCard } from '@/components/ui/PreviewCard'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import { FEATURED_EVENT_ID, getEventById, posterUrl } from '@/data/events'
import { SITE } from '@/data/site'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

export function HeroOverlay({
  overlayRef,
}: {
  overlayRef: React.RefObject<HTMLDivElement | null>
}) {
  const location = useLocation()
  const { ids: savedIds } = useSaved()
  const featured = getEventById(FEATURED_EVENT_ID)
  const isFeaturedSaved = featured ? savedIds.includes(featured.id) : false
  const dept = featured ? DEPARTMENT_BY_ID[featured.dept] : undefined

  const handleToggleFeatured = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!featured) return
    const saved = toggleSavedEvent(featured.id)
    notifyBookmark(featured.name, saved, featured.id)
  }

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none absolute inset-0 z-40 flex flex-col justify-end"
    >
      {/* Subtle lower-left local contrast scrim ONLY under Explore Events + Hyderabad */}
      <div
        aria-hidden="true"
        className="hero-corner-scrim-bl pointer-events-none absolute bottom-0 left-0 h-56 w-[min(92vw,460px)]"
      />

      <div className="safe-x safe-bottom relative mx-auto flex w-full max-w-[1440px] items-end justify-between gap-4 pb-5 md:pb-8">
        {/* Lower Left: Explore Events + Location pin */}
        <div className="pointer-events-auto flex flex-col items-start gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              size="lg"
              surface="frosted"
              tone="default"
              icon={<ArrowRight className="size-4" />}
              iconPosition="end"
              className="min-h-[48px] text-[#171417]"
            >
              <Link to="/events">Explore Events</Link>
            </Button>
          </div>
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-white drop-shadow-[0_1px_4px_rgba(17,14,18,0.65)]">
            <MapPin aria-hidden="true" className="size-4 text-[#FF5367]" />
            <span>{SITE.locationShort}</span>
          </p>
        </div>

        {/* Lower Centre: Quiet scroll cue */}
        <a
          href="#departments"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('departments')?.scrollIntoView({ behavior: 'smooth' })
          }}
          aria-label="Scroll to departments"
          className="nnrg-down-cue pointer-events-auto hidden flex-col items-center gap-1 rounded-full bg-[#110E12]/35 px-3 py-2 text-[11px] font-medium tracking-wider text-white/95 uppercase backdrop-blur-xs md:inline-flex"
        >
          <span>Scroll</span>
          <ArrowDown aria-hidden="true" className="size-3.5" />
        </a>

        {/* Lower Right (Desktop): One small offset stack featuring Speak Sphere */}
        {featured && dept && (
          <div className="pointer-events-auto relative hidden w-[264px] md:block">
            {/* Subtle offset card silhouettes behind */}
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-2 translate-y-2 rounded-[22px] border border-white/25 bg-[#110E12]/28"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-1 translate-y-1 rounded-[22px] border border-white/30 bg-[#FAF8F5]/38"
            />
            <PreviewCard surface="frosted" className="relative p-3">
              <div className="flex items-stretch gap-3">
                <Link
                  to={`/events/${featured.id}`}
                  state={{ background: location }}
                  className="vt-poster-featured block h-[76px] w-[76px] shrink-0 overflow-hidden rounded-xl bg-[#110E12]"
                >
                  <img
                    src={posterUrl(featured.poster, 240)}
                    alt={`${featured.name} poster`}
                    width={76}
                    height={76}
                    className="h-full w-full object-contain"
                    loading="eager"
                    decoding="async"
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                  <div>
                    <p className="truncate text-[11px] font-semibold tracking-wide text-[#A6192E] uppercase">
                      {dept.fullName}
                    </p>
                    <Link
                      to={`/events/${featured.id}`}
                      state={{ background: location }}
                      className="mt-0.5 block truncate text-[15px] font-bold text-[#171417] hover:text-[#A6192E]"
                    >
                      {featured.name}
                    </Link>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleToggleFeatured}
                      aria-label={
                        isFeaturedSaved
                          ? `Remove ${featured.name} from saved`
                          : `Save ${featured.name}`
                      }
                      aria-pressed={isFeaturedSaved}
                      className={cn(
                        'inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors',
                        isFeaturedSaved
                          ? 'border-[#A6192E]/40 bg-[#F7E9EC] text-[#A6192E]'
                          : 'border-[#171417]/12 bg-white/75 text-[#171417] hover:bg-white',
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
                      className="inline-flex size-8 items-center justify-center rounded-full bg-[#171417] text-white transition-transform hover:scale-105"
                    >
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </PreviewCard>
          </div>
        )}
      </div>
    </div>
  )
}
