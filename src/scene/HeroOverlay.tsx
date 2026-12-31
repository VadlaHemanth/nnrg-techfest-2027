import { ArrowRight, ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'

export function HeroOverlay({ onExplore }: {
  onExplore: React.MouseEventHandler<HTMLElement>
}) {
  return (
    <div className="campus-controls pointer-events-none absolute inset-x-0 top-0 z-40 flex items-end justify-center">
      <div aria-hidden className="hero-edge-vignette absolute inset-0" />
      <div aria-hidden className="hero-bottom-scrim absolute inset-x-0 bottom-0 h-52" />
      <div className="safe-x relative mx-auto flex w-full max-w-[1440px] flex-col items-center gap-3 pb-[max(20px,env(safe-area-inset-bottom))] text-center md:gap-3.5 md:pb-9">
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
        <p className="hero-scroll-cue inline-flex flex-col items-center gap-1 text-[13px] font-medium tracking-[0.04em] text-white/95">
          <span>Scroll to explore</span>
          <ChevronDown aria-hidden className="hero-scroll-chevron size-4 text-white/90" />
        </p>
      </div>
    </div>
  )
}
