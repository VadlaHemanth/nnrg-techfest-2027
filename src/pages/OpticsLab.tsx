import { HERO_MEDIA, landscape, portrait } from '@/scene/heroImages'
import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Compass, Layers } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MotionSwitch } from '@/components/ui/MotionSwitch'
import { SearchField } from '@/components/ui/SearchField'
import { PreviewCard } from '@/components/ui/PreviewCard'
import { EVENTS, FEATURED_EVENT_ID, getEventById, posterUrl } from '@/data/events'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import { useFxMode } from '@/lib/fx'

export function OpticsLab() {
  const fx = useFxMode()
  const [motionOn, setMotionOn] = useState(true)
  const [lastPick, setLastPick] = useState<string>('None')
  const featured = getEventById(FEATURED_EVENT_ID)!

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#5fa3e5]">
      <div className="pointer-events-none fixed inset-0">
        <picture className="block h-full w-full">
          <source media={portrait} type="image/avif" srcSet={HERO_MEDIA.m.baseAvif} sizes={HERO_MEDIA.m.sizes} />
          <source media={portrait} type="image/webp" srcSet={HERO_MEDIA.m.baseWebp} sizes={HERO_MEDIA.m.sizes} />
          <source media={landscape} type="image/avif" srcSet={HERO_MEDIA.d.baseAvif} sizes={HERO_MEDIA.d.sizes} />
          <source media={landscape} type="image/webp" srcSet={HERO_MEDIA.d.baseWebp} sizes={HERO_MEDIA.d.sizes} />
          <img src={HERO_MEDIA.d.baseSrc} alt="" className="h-full w-full object-cover" />
        </picture>
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col justify-between p-6 md:p-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="rounded-full bg-[#110E12]/65 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm">
            Optics Lab · fx={fx}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-white drop-shadow">Motion</span>
            <MotionSwitch checked={motionOn} onChange={setMotionOn} label="Lab Motion" dark size="sm" />
            <Button asChild tone="cherry" size="lg">
              <Link to="/events">Register</Link>
            </Button>
          </div>
        </header>

        <section className="my-auto flex flex-col items-start gap-6 py-12">
          <SearchField
            label="Search events"
            placeholder="Search 31 NNRG events…"
            className="w-full max-w-sm"
            layers={[
              {
                value: 'events',
                label: 'Events',
                icon: <Compass className="size-4" />,
                items: EVENTS.map((e) => ({
                  value: e.id,
                  label: e.name,
                  description: DEPARTMENT_BY_ID[e.dept].fullName,
                  keywords: [DEPARTMENT_BY_ID[e.dept].name],
                })),
              },
              {
                value: 'depts',
                label: 'Departments',
                icon: <Layers className="size-4" />,
                items: Object.values(DEPARTMENT_BY_ID).map((d) => ({
                  value: d.id,
                  label: d.fullName,
                  description: d.name,
                })),
              },
            ]}
            onAction={(item) => setLastPick(item.label)}
          />

          <div className="flex flex-wrap items-center gap-3">
            <Button
              asChild
              size="lg"
              tone="dark"
              icon={<ArrowRight className="size-4" />}
              iconPosition="end"
            >
              <Link to="/events">Explore Events</Link>
            </Button>
            <span className="rounded-full bg-[#110E12]/60 px-3 py-1.5 text-xs text-white">
              Last picked: {lastPick} · Motion: {motionOn ? 'On' : 'Off'}
            </span>
          </div>
        </section>

        <div className="flex justify-end">
          <PreviewCard surface="frosted" className="w-[260px] p-3">
            <div className="flex items-center gap-3">
              <img
                src={posterUrl(featured.poster, 180)}
                alt={featured.name}
                className="h-16 w-12 rounded-lg object-cover"
              />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#A6192E]">
                  {DEPARTMENT_BY_ID[featured.dept].fullName}
                </p>
                <p className="text-sm font-bold text-[#171417]">{featured.name}</p>
              </div>
            </div>
          </PreviewCard>
        </div>
      </div>
    </main>
  )
}
