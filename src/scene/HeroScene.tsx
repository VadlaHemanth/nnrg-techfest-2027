import { useLayoutEffect, useRef } from 'react'
import { useMediaQuery } from '@/lib/glassReady'
import { getMotionEnabled, useMotionEnabled } from '@/state/motion'
import anchorsData from './anchors.json'
import { HERO_MEDIA, landscape, portrait } from './heroImages'
import { HeroOverlay } from './HeroOverlay'
import './shell.css'
import { anchorCampus } from './campusViewport'
import { createTitleGlow } from './titleGlow'
import { LIFT_END, useExploreEvents } from './useExploreEvents'

function ramp(x: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (x - start) / Math.max(0.0001, end - start)))
}

function ease(t: number) {
  return t * t * (3 - 2 * t)
}

export function HeroScene() {
  const motion = useMotionEnabled()
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const section = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const world1Ref = useRef<HTMLDivElement>(null)
  const titleWrapRef = useRef<HTMLDivElement>(null)
  const titleMoveRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayWrapRef = useRef<HTMLDivElement>(null)
  const fadeVeilRef = useRef<HTMLDivElement>(null)
  const { explore, reveal } = useExploreEvents()

  useLayoutEffect(() => {
    if (section.current && stageRef.current) return anchorCampus(section.current, stageRef.current)
  }, [])

  useLayoutEffect(() => {
    const home = section.current
    const stage = stageRef.current
    const world1 = world1Ref.current
    const titleWrap = titleWrapRef.current
    const titleMove = titleMoveRef.current
    const overlayWrap = overlayWrapRef.current
    const fadeVeil = fadeVeilRef.current
    const actions = overlayWrap?.querySelector<HTMLElement>('.campus-actions')
    const revealButton = actions?.querySelector<HTMLButtonElement>('.hero-reveal')
    if (!home || !stage || !world1 || !titleWrap || !titleMove || reduced) return
    const camera = motion && getMotionEnabled()
    if (!camera && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const qa = new URLSearchParams(location.search).get('qa') === '1'
    let mob = false
    let vh = 0
    let track = 1
    let zoom = 1
    let focusX = 0
    let photoWidth = 0
    let stageWidth = 0
    let panY = 0
    let hiddenDelta = 0
    let lift = 1
    let zoomEnd = 1
    let fadeStart = 1
    let fadeEnd = 1
    let lastY = -1
    let lastTitleP = -1
    let lastZoomU = -1
    let lastVeilA = -1
    let lastW1Hidden = false

    const glow = canvasRef.current
      ? createTitleGlow({
          container: titleMove,
          visualCanvas: canvasRef.current,
          getWorldEl: () => world1Ref.current,
          getMaskUrl: () => (mob ? HERO_MEDIA.m.skyMask : HERO_MEDIA.d.skyMask),
        })
      : null

    function layoutHero() {
      vh = stage!.clientHeight
      mob = window.matchMedia(portrait).matches
      // Motion Off freezes the camera, but keeps the clipped ink interactive.
      if (!camera) {
        glow?.setRevealed(true)
        glow?.markDirty()
        return
      }
      const { master, portico, signTopY, mainRoofY } = mob ? anchorsData.mobile : anchorsData.desktop
      photoWidth = world1!.offsetWidth
      stageWidth = stage!.clientWidth
      const height = world1!.offsetHeight
      const sign = signTopY / master.h
      const header = document.querySelector('header')?.offsetHeight ?? 72
      const titleTop = titleWrap!.offsetTop
      const skyBottom = mob ? mainRoofY + 48 : anchorsData.desktop.engPharmGapSkyBottomY + 30
      hiddenDelta = skyBottom / master.h * height - titleTop + 12

      // The midpoint between the outer pillars is left of centre in the wide
      // master. Centre it horizontally and leave room above the sign for the
      // raised title, even on shallow screens.
      zoom = mob ? 1.48 : 1.34
      const pillarX = (portico.colLeftOuter + portico.colRightOuter) / (2 * master.w)
      const pillarY = (portico.canopyTop + portico.stepsBottom) / (2 * master.h)
      const signY = world1!.offsetTop
      const typeGap = signY + titleTop - sign * height - header
      const room = Math.max(0, typeGap - (vh < 480 ? 8 : 12))
      // Very wide and short viewports have less vertical clearance between
      // the roof and the fixed, centred action. Keep all four columns visible.
      const exploreLink = actions?.querySelector('a')
      const controls = exploreLink
        ? stage!.getBoundingClientRect().bottom - exploreLink.getBoundingClientRect().top
        : 60
      const steps = (portico.stepsBottom - signTopY) / master.h * height
      const maxScale = (vh - controls - 6 - signY + room) / steps
      zoom = Math.max(1.08, Math.min(zoom, maxScale))
      const rise = Math.min(room, Math.max(0, signY + (pillarY - sign) * height * zoom - vh / 2))
      focusX = (0.5 - pillarX) * photoWidth
      panY = (0.5 - sign) * height * (zoom - 1) - rise
      // The photo must still cover the stage below the entrance.
      panY = Math.max(panY, (1 - sign) * (vh - height) - height * (zoom - 1) / 2)
      track = Math.max(1, home!.offsetHeight - vh)
      lift = Math.round(track * LIFT_END)
      zoomEnd = track + vh * 0.24
      fadeStart = track + vh * 0.1
      fadeEnd = track + vh - header

      lastY = lastTitleP = lastZoomU = lastVeilA = -1
      lastW1Hidden = false
      world1!.style.visibility = 'visible'
      paint()
      glow?.markDirty()
    }

    function paint() {
      const y = Math.max(0, Math.min(window.scrollY, Math.max(zoomEnd, fadeEnd)))
      if (lastY === y) return
      lastY = y
      const p = Math.min(1, y / track)

      // Scroll and Explore paint the same reversible sequence.
      const titleP = ramp(y, 0, lift)
      const ty = hiddenDelta * (1 - ease(titleP))
      if (titleP !== lastTitleP) {
        if (lastTitleP === -1 || (titleP === 1) !== (lastTitleP === 1)) {
          actions?.toggleAttribute('data-lifted', titleP === 1)
        }
        lastTitleP = titleP
        titleMove!.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`
        titleMove!.style.opacity = String(ease(ramp(titleP, 0.02, 0.5)))
        if (revealButton) {
          if (titleP === 1 && document.activeElement === revealButton) {
            actions?.querySelector('a')?.focus({ preventScroll: true })
          }
          revealButton.style.opacity = String(1 - ease(ramp(titleP, 0.78, 1)))
          revealButton.style.visibility = titleP === 1 ? 'hidden' : 'visible'
        }
      }

      // Finish the push while the sticky stage is leaving and Events is entering.
      const travel = ramp(y, lift, zoomEnd)
      const zoomU = ease(travel)
      const scale = 1 + (zoom - 1) * zoomU
      if (zoomU !== lastZoomU) {
        lastZoomU = zoomU
        // Settle the entrance on centre as the fade begins. Never pan
        // beyond the photograph on viewports with no horizontal bleed.
        const maxPan = Math.max(0, (photoWidth * scale - stageWidth) / 2)
        const x = Math.min(maxPan, focusX * scale * ease(ramp(travel, 0, 0.7)))
        world1!.style.transform = `translate3d(${x}px, ${panY * zoomU}px, 0) scale(${scale})`
        // Keep the type centred at its original size, anchored to the roof.
        titleWrap!.style.transform = `translate3d(${-x / scale}px, 0, 0) scale(${1 / scale})`
      }

      // As the approaching Events section fills the viewport, dissolve just
      // the remaining campus above it. The mapping also holds in reverse.
      const veilA = ease(ramp(y, fadeStart, fadeEnd))
      const overlayA = 1 - veilA
      if (overlayWrap && veilA !== lastVeilA) {
        overlayWrap.style.opacity = overlayA.toFixed(4)
        overlayWrap.style.visibility = overlayA <= 0.01 ? 'hidden' : 'visible'
      }

      if (fadeVeil && veilA !== lastVeilA) {
        lastVeilA = veilA
        fadeVeil.style.opacity = veilA.toFixed(4)
        const hideW1 = veilA >= 0.999
        if (hideW1 !== lastW1Hidden) {
          lastW1Hidden = hideW1
          world1!.style.visibility = hideW1 ? 'hidden' : 'visible'
        }
      }

      // Keep stars + cursor glints + proximity glow alive while title is visible on rise, zoom, and return
      const titleStillVisible = titleP > 0.05 && veilA < 0.95
      glow?.setRevealed(titleStillVisible)

      if (qa) {
        Object.assign(window, {
          __nnrgProgress: p,
          __nnrgTitleY: ty,
          __nnrgZoom: scale,
        })
      }
    }

    const observer = new ResizeObserver(layoutHero)
    observer.observe(home)
    observer.observe(stage)
    if (actions) observer.observe(actions)
    if (actions?.parentElement) observer.observe(actions.parentElement)
    layoutHero()
    void document.fonts?.ready.then(() => glow?.markDirty())
    if (camera) window.addEventListener('scroll', paint, { passive: true })

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', paint)
      glow?.destroy()
      actions?.removeAttribute('data-lifted')
      for (const el of [world1, titleWrap, titleMove, overlayWrap, fadeVeil, revealButton]) {
        if (!el) continue
        el.style.removeProperty('transform')
        el.style.removeProperty('opacity')
        el.style.removeProperty('visibility')
      }
    }
  }, [motion, reduced])

  return (
    <section
      id="home"
      ref={section}
      aria-label="NNRG Tech Fest 2027 campus introduction"
      className="nnrg-hero-track"
    >
      <div ref={stageRef} className="campus-stage sticky top-0 w-full">
        {/* Single wide NNRG campus photo at all times + rising title behind real roof */}
        <div ref={world1Ref} className="hero-world hero-world-1 pointer-events-none">
          <picture data-hero-base="" className="hero-photo">
            <source media={portrait} type="image/avif" srcSet={HERO_MEDIA.m.baseAvif} sizes={HERO_MEDIA.m.sizes} />
            <source media={portrait} type="image/webp" srcSet={HERO_MEDIA.m.baseWebp} sizes={HERO_MEDIA.m.sizes} />
            <source media={landscape} type="image/avif" srcSet={HERO_MEDIA.d.baseAvif} sizes={HERO_MEDIA.d.sizes} />
            <source media={landscape} type="image/webp" srcSet={HERO_MEDIA.d.baseWebp} sizes={HERO_MEDIA.d.sizes} />
            <img
              src={HERO_MEDIA.d.baseSrc}
              decoding="async"
              fetchPriority="high"
              alt="Nalla Narasimha Reddy Group of Institutions integrated campus"
              className="block h-full w-full object-cover"
            />
          </picture>

          <div className="hero-sky-clip">
            <div ref={titleWrapRef} className="hero-type-position">
              <div ref={titleMoveRef} className="nnrg-title-move">
                <h1 id="campus-title" aria-label="NNRG TECH FEST 2027" className="flex flex-col items-center">
                  <span data-title-line="" className="nnrg-title-line">NNRG<i aria-hidden className="inline-block w-0" /></span>
                  <span className="nnrg-title-tail">
                    <span data-title-line="" className="nnrg-title-line">TECH FEST<i aria-hidden className="inline-block w-0" /></span>
                    <span data-title-line="" className="nnrg-title-line">2027<i aria-hidden className="inline-block w-0" /></span>
                  </span>
                </h1>
                <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Simple seamless theme-matched dissolve into Events */}
        <div ref={fadeVeilRef} aria-hidden="true" className="hero-fade-veil pointer-events-none" />

        <div ref={overlayWrapRef} className="hero-overlay-wrap">
          <HeroOverlay onExplore={explore} onReveal={reveal} />
        </div>
      </div>
    </section>
  )
}
