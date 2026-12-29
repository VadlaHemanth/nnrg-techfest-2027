import { Link } from 'react-router'
import { HeroScene } from '@/scene/HeroScene'
import { DEPARTMENTS } from '@/data/departments'
import { EVENTS } from '@/data/events'

export function HomePage() {
  return (
    <main id="main" className="min-h-screen bg-[#FAF8F5]">
      <HeroScene />

      {/* Phase 5 porcelain landing stub for seamless unpin verification */}
      <section
        id="departments"
        aria-labelledby="depts-heading"
        className="nnrg-gallery-bg min-h-screen px-4 py-24 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-[1280px]">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">
            Beyond the gate
          </p>
          <h2
            id="depts-heading"
            className="mt-2 text-[clamp(30px,4vw,52px)] font-bold tracking-tight text-[#171417]"
          >
            Six departments. One campus.
          </h2>
          <p className="mt-3 max-w-2xl text-base text-[#625960]">
            31 events across six departments at Nalla Narasimha Reddy Group of Institutions.
            (Interactive department decks, catalogue, Saved, Register queue, Team book, FAQ, and
            arrival map are built in Phases 6–7.)
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
            {DEPARTMENTS.map((d) => {
              const count = EVENTS.filter((e) => e.dept === d.id).length
              return (
                <Link
                  key={d.id}
                  to={`/departments/${d.id}`}
                  className="rounded-3xl border border-[#E5DDDF] bg-white/90 p-6 shadow-xs transition-transform hover:-translate-y-1"
                >
                  <h3 className="text-lg font-bold text-[#171417]">{d.fullName}</h3>
                  <p className="mt-1 text-sm text-[#625960]">{count} events</p>
                </Link>
              )
            })}
          </div>
        </div>
      </section>
    </main>
  )
}
