import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'

export function HeroOverlay({ onExplore, onReveal }: {
  onExplore: React.MouseEventHandler<HTMLElement>
  onReveal: React.MouseEventHandler<HTMLButtonElement>
}) {
  return (
    <>
      <div aria-hidden className="hero-edge-vignette absolute inset-0" />
      <div aria-hidden className="hero-bottom-scrim absolute inset-x-0 bottom-0" />
      <div className="campus-controls pointer-events-none absolute inset-x-0 top-0 z-40 flex items-end justify-center">
        <div className="campus-actions relative mx-auto flex flex-col items-center text-center">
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
          <button
            type="button"
            className="hero-reveal pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
            onClick={onReveal}
            aria-controls="campus-title"
          >
            <ChevronUp aria-hidden className="size-4" />
            Reveal title
          </button>
          <p className="hero-scroll-cue inline-flex items-center gap-1 text-[13px] font-medium text-white/95">
            Scroll to explore
            <ChevronDown aria-hidden className="hero-scroll-chevron size-4" />
          </p>
        </div>
      </div>
    </>
  )
}
