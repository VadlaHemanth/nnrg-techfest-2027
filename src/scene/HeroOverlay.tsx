import { ArrowDown, ArrowRight, MapPin, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DEPARTMENTS } from '@/data/departments'
import { EVENTS } from '@/data/events'
import { SITE } from '@/data/site'
import { useMotionEnabled } from '@/state/motion'

export function HeroOverlay({
  overlayRef,
  topPillRef,
}: {
  overlayRef: React.RefObject<HTMLDivElement | null>
  topPillRef?: React.RefObject<HTMLDivElement | null>
}) {
  const motionOn = useMotionEnabled()

  const scrollToDepartments = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    document
      .getElementById('departments')
      ?.scrollIntoView({ behavior: motionOn ? 'smooth' : 'auto' })
  }

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none absolute inset-0 z-40 flex flex-col justify-between"
    >
      {/* Subtle corner & edge fade vignette so controls float cleanly without darkening campus */}
      <div aria-hidden="true" className="hero-edge-vignette pointer-events-none absolute inset-0" />

      {/* Subtle lower-left local contrast scrim ONLY under Explore Events + Hyderabad */}
      <div
        aria-hidden="true"
        className="hero-corner-scrim-bl pointer-events-none absolute bottom-0 left-0 h-56 w-[min(92vw,460px)]"
      />

      {/* Top-center translucent Liquid Glass Edition Pill (fades out before headline rises) */}
      <div
        ref={topPillRef}
        className={
          motionOn
            ? 'relative flex justify-center px-4 pt-[80px] sm:pt-[88px]'
            : 'pointer-events-none relative flex justify-center px-4 pt-[80px] opacity-0 sm:pt-[88px]'
        }
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#110E12]/38 px-4 py-1.5 text-xs font-medium tracking-wide text-white/95 shadow-[0_8px_28px_rgba(0,0,0,0.22)] backdrop-blur-md">
          <span
            aria-hidden="true"
            className="size-2 rounded-full bg-[#FF5367] shadow-[0_0_10px_#FF5367]"
          />
          <span className="whitespace-nowrap">
            NNRG Tech Fest 2027 · {DEPARTMENTS.length} Departments · {EVENTS.length} Events
          </span>
        </div>
      </div>

      {/* Bottom anchored controls — clean, balanced, zero floating right-corner event cards */}
      <div className="safe-x safe-bottom relative mx-auto flex w-full max-w-[1440px] items-end justify-between gap-4 pb-5 md:pb-8">
        {/* Lower Left: Explore Events + Location pin */}
        <div className="pointer-events-auto flex flex-col items-start gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              size="lg"
              surface="frosted"
              tone="cherry"
              icon={<ArrowRight className="size-4" />}
              iconPosition="end"
              className="min-h-[48px] text-white"
            >
              <a href="#departments" onClick={scrollToDepartments}>
                Explore Events
              </a>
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
          onClick={scrollToDepartments}
          aria-label="Scroll to departments"
          className="nnrg-down-cue pointer-events-auto hidden flex-col items-center gap-1 rounded-full border border-white/20 bg-[#110E12]/38 px-3.5 py-2 text-[11px] font-medium tracking-wider text-white/95 uppercase backdrop-blur-md md:inline-flex"
        >
          <span>Scroll</span>
          <ArrowDown aria-hidden="true" className="size-3.5" />
        </a>

        {/* Lower Right (Desktop): Balanced minimal glass stat chip (NOT a stacked card) */}
        <a
          href="#departments"
          onClick={scrollToDepartments}
          className="pointer-events-auto hidden items-center gap-2 rounded-full border border-white/25 bg-[#110E12]/42 px-4 py-2.5 text-xs font-medium text-white/95 shadow-[0_8px_28px_rgba(0,0,0,0.22)] backdrop-blur-md transition-colors hover:border-[#FF5367]/50 hover:bg-[#450D20]/60 md:inline-flex"
        >
          <Sparkles aria-hidden="true" className="size-3.5 text-[#FF5367]" />
          <span className="tabular-nums">
            {DEPARTMENTS.length} Departments · {EVENTS.length} Events
          </span>
        </a>
      </div>
    </div>
  )
}
