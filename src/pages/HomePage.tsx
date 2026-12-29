import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Footer } from '@/components/layout/Footer'
import { AboutSection } from '@/components/sections/AboutSection'
import { ArrivalSection } from '@/components/sections/ArrivalSection'
import { DepartmentsSection } from '@/components/sections/DepartmentsSection'
import { FaqSection } from '@/components/sections/FaqSection'
import { HowToRegisterSection } from '@/components/sections/HowToRegisterSection'
import { TeamSection } from '@/components/sections/TeamSection'
import { HeroScene } from '@/scene/HeroScene'

export function HomePage() {
  const location = useLocation()

  useEffect(() => {
    const hash = location.hash
    if (!hash) return
    const id = hash === '#events' ? 'departments' : hash.slice(1)
    const timer = window.setTimeout(() => {
      const el = document.getElementById(id)
      if (!el) return
      el.scrollIntoView({ behavior: 'auto' })
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.scrollIntoView({ behavior: 'auto' })
        })
      })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [location.hash])

  return (
    <main id="main" className="min-h-screen bg-[#FAF8F5] dark:bg-[#0B070A]">
      <HeroScene />
      <DepartmentsSection />
      <HowToRegisterSection />
      <AboutSection />
      <TeamSection />
      <FaqSection />
      <ArrivalSection />
      <Footer />
    </main>
  )
}
