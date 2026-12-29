import { Footer } from '@/components/layout/Footer'
import { EventsExplorer } from '@/components/sections/EventsExplorer'

export function EventsPage() {
  return (
    <>
      <main id="main" className="min-h-screen pt-[var(--header-h)]">
        <EventsExplorer standalone />
      </main>
      <Footer />
    </>
  )
}
