import { Link } from 'react-router'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] pt-[76px]">
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-20 text-center"
      >
        <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">404</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-[#171417]">Page not found</h1>
        <p className="mt-3 text-base text-[#625960]">
          We couldn&apos;t find that route. Return to the campus homepage or browse all 31 events.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" tone="cherry">
            <Link to="/events">All Events</Link>
          </Button>
          <Button asChild size="lg">
            <Link to="/">Back Home</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  )
}
