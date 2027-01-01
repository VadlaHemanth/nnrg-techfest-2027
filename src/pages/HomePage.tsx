import { Suspense, useContext, useLayoutEffect, useRef } from 'react'
import { Footer } from '@/components/layout/Footer'
import { AboutSection } from '@/components/sections/AboutSection'
import { ArrivalSection } from '@/components/sections/ArrivalSection'
import { EventsExplorer } from '@/components/sections/EventsExplorer'
import { FaqSection } from '@/components/sections/FaqSection'
import { HowToRegisterSection } from '@/components/sections/HowToRegisterSection'
import { TeamSection } from '@/components/sections/TeamSection'
import { Designs } from '@/designs'
import { HeroScene } from '@/scene/HeroScene'
import { getMotionEnabled } from '@/state/motion'

export function HomePage() {
  const main = useRef<HTMLElement>(null)
  const designs = useContext(Designs)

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
      { rootMargin: `${Math.round(innerHeight * 1.6)}px 0px` },
    )
    observer.observe(events)
    const cancelIdle = () => window.clearTimeout(timer)
    const scheduleMotionPrep = () => {
      if (!getMotionEnabled()) return
      // Only clear data-campus-start on a quiet idle window when the visitor has not
      // already started scrolling/Explore, so card layout never hitches active playback.
      window.addEventListener('scroll', cancelIdle, { passive: true, once: true })
      timer = window.setTimeout(() => {
        window.removeEventListener('scroll', cancelIdle)
        if (window.scrollY === 0) {
          prepare()
          observer.disconnect()
        }
      }, 1800)
    }
    if (document.documentElement.hasAttribute('data-campus-loading')) {
      window.addEventListener('campus:ready', scheduleMotionPrep, { once: true })
    } else {
      scheduleMotionPrep()
    }
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', cancelIdle)
      window.removeEventListener('campus:ready', scheduleMotionPrep)
      observer.disconnect()
    }
  }, [])

  return (
    <main ref={main} id="main" data-campus-start="" className="min-h-screen bg-[#FAF8F5] dark:bg-[#0B070A]">
      <HeroScene />
      <Suspense>
        <EventsExplorer design={designs.events} />
      </Suspense>
      <Suspense>
        <HowToRegisterSection />
        <AboutSection />
        <TeamSection design={designs.team} />
        <FaqSection />
        <ArrivalSection />
        <Footer />
      </Suspense>
    </main>
  )
}
