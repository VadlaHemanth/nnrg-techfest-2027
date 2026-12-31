import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { useMediaQuery } from '@/lib/glassReady'
import { getMotionEnabled, useMotionEnabled } from '@/state/motion'
import { HeroOverlay } from './HeroOverlay'
import { imageSet, portrait, type Layer } from './heroImages'
import layers from './layers.json'
import { createTitleGlow } from './titleGlow'
import { useExploreEvents } from './useExploreEvents'

export function HeroLayer({ layer }: { layer: Layer }) {
  const mobile = imageSet('m', layer)
  const desktop = imageSet('d', layer)
  const style = {
    '--top-d': layers.d[layer].top * 100 + '%',
    '--height-d': layers.d[layer].height * 100 + '%',
    '--top-m': layers.m[layer].top * 100 + '%',
    '--height-m': layers.m[layer].height * 100 + '%',
  } as CSSProperties
  return (
    <picture className="hero-layer" data-layer={layer} style={style}>
      <source media={portrait} srcSet={mobile.srcSet} sizes={mobile.sizes} />
      <img
        {...desktop}
        decoding="async"
        fetchPriority={layer === 'sky' ? 'high' : 'auto'}
        alt={layer === 'building' ? 'Nalla Narasimha Reddy Group of Institutions integrated campus' : ''}
        className="block h-full w-full"
      />
    </picture>
  )
}

function ramp(x: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (x - start) / (end - start)))
}

function ease(t: number) {
  return t * t * (3 - 2 * t)
}

export function HeroScene() {
  const motion = useMotionEnabled()
  const narrow = useMediaQuery(portrait + ' and (width < 600px)')
  const section = useRef<HTMLElement>(null)
  const title = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const explore = useExploreEvents()

  useLayoutEffect(() => {
    if (!motion || !getMotionEnabled()) return
    const home = section.current!
    const stage = home.querySelector<HTMLElement>('.campus-stage')!
    const camera = home.querySelector<HTMLElement>('.hero-camera')!
    const ground = home.querySelector<HTMLElement>('[data-layer="ground"]')!
    const building = home.querySelector<HTMLElement>('[data-layer="building"]')!
    const lettering = title.current!
    const titleFrame = lettering.parentElement!
    const glow = createTitleGlow(lettering, canvas.current!)
    const qa = new URLSearchParams(location.search).get('qa') === '1'
    let track = 0
    let height = 0
    let mobile = false
    let last = -1
    let lastLand = -1
    let lastRise = -1
    let lastText = -1
    let lastZoom = -1
    let lastLeave = -1

    // Sticky positioning owns the pin and the slide into Events. Scroll and
    // Explore both drive just this one projection, with no React frame state.
    function paint() {
      const y = Math.max(0, Math.min(scrollY, track + height))
      if (last === y) return
      last = y
      const p = y / track
      const land = ramp(p, 0, 0.23)
      const rise = ramp(p, 0.23, 0.51)
      const text = ramp(p, 0.51, 0.69)
      const zoom = ramp(p, 0.66, 1.1)
      const leave = ramp(y - track, 0, height)
      if (land !== lastLand) {
        lastLand = land
        ground.style.transform = `translate3d(0,${100 * (1 - land) ** 2}%,0)`
        ground.style.opacity = String(ease(ramp(land, 0, 0.86)))
      }
      if (rise !== lastRise) {
        lastRise = rise
        building.style.transform = `translate3d(0,${(mobile ? 76 : 82) * (1 - rise) ** 1.65}%,0)`
        building.style.opacity = String(ease(ramp(rise, 0, 0.21)))
      }
      if (text !== lastText) {
        lastText = text
        lettering.style.transform = `translate3d(0,${108 * (1 - text) ** 2}%,0)`
        lettering.style.opacity = String(ease(ramp(text, 0, 0.24)))
      }
      glow.setRevealed(text > 0 && leave < 1)
      // Track the off-centre desktop façade. Keep the headline anchored to
      // the sign while letting the nearer photo planes grow faster than type.
      if (zoom !== lastZoom) {
        lastZoom = zoom
        const scale = 1 + 0.82 * zoom ** 1.5
        const pan = mobile ? 0 : 18 * (scale - 1)
        const typeScale = (1 + (mobile ? 0.05 : 0.1) * (scale - 1)) / scale
        camera.style.transform = `translate3d(${pan}%,0,0) scale(${scale})`
        titleFrame.style.transform = `translate3d(calc(-50% - ${pan / scale}vw),0,0) scale(${typeScale})`
      }
      if (leave !== lastLeave) {
        lastLeave = leave
        stage.style.opacity = String(1 - ease(leave))
      }
      if (qa) Object.assign(window, { __nnrgProgress: Math.min(1, p) })
    }
    function measure() {
      height = stage.clientHeight
      mobile = matchMedia(portrait).matches
      track = Math.max(1, home.offsetHeight - height)
      last = lastLand = lastRise = lastText = lastZoom = lastLeave = -1
      paint()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(home)
    observer.observe(stage)
    measure()
    window.addEventListener('scroll', paint, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', paint)
      glow.destroy()
      for (const el of [ground, building, lettering, titleFrame, camera, stage]) {
        el.style.removeProperty('transform')
        el.style.removeProperty('opacity')
      }
    }
  }, [motion])

  return (
    <section id="home" ref={section} aria-label="NNRG Tech Fest 2027 campus introduction" className="nnrg-hero-track">
      <div className="campus-stage sticky top-0 w-full">
        <div className="hero-camera pointer-events-none absolute inset-0">
          <div className="hero-world">
            <HeroLayer layer="sky" />
            <div className="hero-type-position">
              <div ref={title} className="nnrg-title-move">
                <h1 aria-label="NNRG TECH FEST 2027" className="flex flex-col items-center">
                  {(narrow ? ['NNRG', 'TECH FEST', '2027'] : ['NNRG', 'TECH FEST 2027']).map(line => (
                    <span key={line} data-title-line="" className="nnrg-title-line">
                      {line}<i aria-hidden className="inline-block w-0" />
                    </span>
                  ))}
                </h1>
                <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
              </div>
            </div>
            <HeroLayer layer="building" />
            <HeroLayer layer="ground" />
          </div>
        </div>
        <HeroOverlay onExplore={explore} />
      </div>
    </section>
  )
}
