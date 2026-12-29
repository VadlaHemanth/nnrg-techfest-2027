import { Footer } from '@/components/layout/Footer'
import { EventsExplorer } from '@/components/sections/EventsExplorer'

export function EventsPage() {
  return (
    <div className="nnrg-gallery-bg min-h-screen pt-[76px]">
      <main id="main" className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-[22px] items-center rounded-full bg-[#A6192E] px-2.5 text-[11px] font-semibold tracking-wider text-white shadow-[0_0_16px_rgba(166,25,46,0.35)]">
              2027
            </span>
            <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
              Choose your challenge
            </p>
          </div>
          <h1 className="mt-2.5 text-[clamp(32px,4.5vw,52px)] leading-[1.06] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]">
            Departments &amp; Events
          </h1>
          <p className="mt-2.5 text-base leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
            Slide between All Events and any of the six departments, search by event name, save your
            shortlist, and open the official registration form when ready.
          </p>
        </div>

        <EventsExplorer syncUrl />
      </main>
      <Footer />
    </div>
  )
}
