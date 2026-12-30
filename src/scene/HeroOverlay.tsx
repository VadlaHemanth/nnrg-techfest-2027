import { ArrowDown, ArrowRight, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { SITE } from '@/data/site'

export function HeroOverlay({ overlayRef, onExplore }: {
  overlayRef: React.RefObject<HTMLDivElement | null>
  onExplore: React.MouseEventHandler<HTMLElement>
}) {
  return (
    <div ref={overlayRef} className="campus-controls pointer-events-none absolute inset-x-0 top-0 z-40 flex items-end">
      <div aria-hidden className="hero-edge-vignette absolute inset-0" />
      <div aria-hidden className="hero-corner-scrim-bl absolute bottom-0 left-0 h-56 w-[min(92vw,460px)]" />
      <div className="safe-x relative mx-auto flex w-full max-w-[1440px] flex-col items-start gap-3 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-10">
        <Button
          asChild
          size="lg"
          tone="cherry"
          onClick={onExplore}
          icon={<ArrowRight />}
          iconPosition="end"
          className="pointer-events-auto"
        >
          <Link to="/#departments">Explore Events</Link>
        </Button>
        <p className="inline-flex items-center gap-2 text-sm font-medium text-white">
          <MapPin aria-hidden className="size-4" />
          {SITE.locationShort}
        </p>
        <ArrowDown
          aria-hidden
          className="absolute bottom-10 left-1/2 hidden size-6 -translate-x-1/2 text-white/90 md:block"
        />
      </div>
    </div>
  )
}
