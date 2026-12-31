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

  // Skip laying out distant event cards during the initial hero curtain, then
  // prepare them either shortly after campus:ready (in motion mode, so anchor
  // jumps and scroll playback never hitch) or when approaching Events.
  useLayoutEffect(() => {
    const page = main.current!
    const events = page.querySelector('#departments')
    let timer = 0
    const prepare = () => {
      window.clearTimeout(timer)
      page.removeAttribute('data-campus-start')
    }
    if (!events || location.hash || scrollY || !('IntersectionObserver' in window)) {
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
      { rootMargin: `${Math.round(innerHeight * 0.9)}px 0px` },
    )
    observer.observe(events)
    const scheduleMotionPrep = () => {
      if (!getMotionEnabled()) return
      timer = window.setTimeout(() => {
        prepare()
        observer.disconnect()
      }, 450)
    }
    if (document.documentElement.hasAttribute('data-campus-loading')) {
      window.addEventListener('campus:ready', scheduleMotionPrep, { once: true })
    } else {
      scheduleMotionPrep()
    }
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('campus:ready', scheduleMotionPrep)
      observer.disconnect()
    }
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
