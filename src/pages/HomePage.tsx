import { Suspense, useLayoutEffect, useRef } from 'react'
import { Footer } from '@/components/layout/Footer'
import { AboutSection } from '@/components/sections/AboutSection'
import { ArrivalSection } from '@/components/sections/ArrivalSection'
import { EventsExplorer } from '@/components/sections/EventsExplorer'
import { FaqSection } from '@/components/sections/FaqSection'
import { HowToRegisterSection } from '@/components/sections/HowToRegisterSection'
import { TeamSection } from '@/components/sections/TeamSection'
import { HeroScene } from '@/scene/HeroScene'
import { getMotionEnabled } from '@/state/motion'

export function HomePage() {
  const main = useRef<HTMLElement>(null)

  // Let static startups skip distant cards, while motion mode measures the
  // deck during startup so mid-scroll layout never spikes during the camera.
  useLayoutEffect(() => {
    const page = main.current!
    const events = page.querySelector('#departments')
    const prepare = () => page.removeAttribute('data-campus-start')
    if (!events || location.hash || scrollY || getMotionEnabled() || !('IntersectionObserver' in window)) {
      prepare()
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          prepare()
          observer.disconnect()
        }
      },
      { rootMargin: `${innerHeight * 2}px 0px` },
    )
    observer.observe(events)
    return () => observer.disconnect()
  }, [])

  return (
    <main ref={main} id="main" data-campus-start="" className="min-h-screen bg-[#FAF8F5] dark:bg-[#0B070A]">
      <HeroScene />
      <Suspense>
        <EventsExplorer />
      </Suspense>
      <Suspense>
        <HowToRegisterSection />
        <AboutSection />
        <TeamSection />
        <FaqSection />
        <ArrivalSection />
        <Footer />
      </Suspense>
    </main>
  )
}
