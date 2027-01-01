import { useContext } from 'react'
import { Footer } from '@/components/layout/Footer'
import { EventsExplorer } from '@/components/sections/EventsExplorer'
import { Designs } from '@/designs'

export function EventsPage() {
  const designs = useContext(Designs)
  return (
    <>
      <main id="main" className="min-h-screen pt-[var(--header-h)]">
        <EventsExplorer standalone design={designs.events} />
      </main>
      <Footer />
    </>
  )
}
