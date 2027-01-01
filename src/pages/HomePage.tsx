import { Suspense } from 'react'
import { Footer } from '@/components/layout/Footer'
import { AboutSection } from '@/components/sections/AboutSection'
import { ArrivalSection } from '@/components/sections/ArrivalSection'
import { EventsExplorer } from '@/components/sections/EventsExplorer'
import { FaqSection } from '@/components/sections/FaqSection'
import { HowToRegisterSection } from '@/components/sections/HowToRegisterSection'
import { TeamSection } from '@/components/sections/TeamSection'
import { HeroScene } from '@/scene/HeroScene'

export function HomePage() {
  return (
    <main id="main" className="min-h-screen bg-[#FAF8F5] dark:bg-[#0B070A]">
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
