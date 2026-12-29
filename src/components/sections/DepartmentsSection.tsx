import { Link } from 'react-router'
import { ArrowLeft, Bookmark } from 'lucide-react'
import { EventsExplorer } from '@/components/sections/EventsExplorer'
import { Button } from '@/components/ui/Button'
import { useMotionEnabled } from '@/state/motion'
import { useSaved } from '@/state/saved'

export function DepartmentsSection() {
  const motionOn = useMotionEnabled()
  const { ids: savedIds } = useSaved()

  return (
    <section
      id="departments"
      aria-labelledby="depts-heading"
      className="nnrg-gallery-bg relative overflow-hidden px-4 py-20 sm:px-6 md:py-24 lg:px-8"
    >
      {/* Subtle architectural edge fade lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E5DDDF] to-transparent dark:via-white/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-24 mx-auto hidden h-[420px] max-w-[1400px] border-x border-[#E5DDDF]/45 lg:block dark:border-white/6"
      />

      <div className="relative mx-auto max-w-[1280px]">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-[22px] items-center rounded-full bg-[#A6192E] px-2.5 text-[11px] font-semibold tracking-wider text-white shadow-[0_0_16px_rgba(166,25,46,0.35)]">
                2027
              </span>
              <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
                Six departments · 31 events
              </p>
            </div>
            <h2
              id="depts-heading"
              className="mt-2.5 text-[clamp(30px,4vw,52px)] leading-[1.06] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]"
            >
              Departments &amp; Events
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
              Slide between All Events and the six departments right here. Filter, search, save your
              shortlist, or open any department to watch its cards deal out from stack to grid.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="lg" icon={<Bookmark className="size-4" />}>
              <Link to="/saved">Saved ({savedIds.length})</Link>
            </Button>
          </div>
        </div>

        {/* Unified Liquid Glass Events Explorer (Slider + Search + All 31 exact-fit 16:9 cards) */}
        <EventsExplorer deferGlass />

        <div className="mt-12 flex justify-start">
          <Button asChild size="md" icon={<ArrowLeft className="size-4" />}>
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault()
                window.scrollTo({ top: 0, behavior: motionOn ? 'smooth' : 'auto' })
              }}
            >
              Back to campus
            </a>
          </Button>
        </div>
      </div>
    </section>
  )
}
