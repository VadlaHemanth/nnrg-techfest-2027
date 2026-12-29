import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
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
  const navigate = useNavigate()

  useEffect(() => {
    const hash = location.hash
    if (!hash) return
    if (hash === '#events') {
      navigate('/events', { replace: true })
      return
    }
    const id = hash.slice(1)
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'auto' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [location.hash, navigate])

  return (
    <main id="main" className="min-h-screen bg-[#FAF8F5]">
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
