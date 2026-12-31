import { useLayoutEffect, useRef } from 'react'
import { useMediaQuery } from '@/lib/glassReady'
import { getMotionEnabled, useMotionEnabled } from '@/state/motion'
import anchorsData from './anchors.json'
import { HERO_MEDIA, landscape, portrait } from './heroImages'
import { HeroOverlay } from './HeroOverlay'
import { createTitleGlow } from './titleGlow'
import { useExploreEvents } from './useExploreEvents'

const DESKTOP_AR = anchorsData.desktop.master.w / anchorsData.desktop.master.h
const MOBILE_AR = anchorsData.mobile.master.w / anchorsData.mobile.master.h

// Gentle, crisp zoom on the single wide campus shot (never blurs or swaps photos)
const MAX_ZOOM = 1.12
let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined

function ramp(x: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (x - start) / Math.max(0.0001, end - start)))
}

function ease(t: number) {
  return t * t * (3 - 2 * t)
}

function easeOutCubic(t: number) {
  const k = 1 - t
  return 1 - k * k * k
}

function computeCoverSize(vw: number, vh: number, ar: number) {
  const w = Math.max(vw, vh * ar)
  const h = w / ar
  return { w, h }
}

function clampToCover(
  vw: number,
  vh: number,
  worldW: number,
  worldH: number,
  scale: number,
  x: number,
  y: number,
) {
  const s = Math.max(1, scale)
  const maxX = Math.max(0, (s * worldW - vw) / 2)
  const maxY = Math.max(0, (s * worldH - vh) / 2)
  return {
    scale: s,
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  }
}

export function HeroScene() {
  const motion = useMotionEnabled()
  const narrow = useMediaQuery(`${portrait} and (width < 600px)`)
  const section = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const world1Ref = useRef<HTMLDivElement>(null)
  const titleWrapRef = useRef<HTMLDivElement>(null)
  const titleMoveRef = useRef<HTMLDivElement>(null)
  const titleElRef = useRef<HTMLHeadingElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayWrapRef = useRef<HTMLDivElement>(null)
  const fadeVeilRef = useRef<HTMLDivElement>(null)
  const explore = useExploreEvents()

  // Responsive world + headline sizing (runs in BOTH Motion On and Motion Off so static hero frames cleanly)
  useLayoutEffect(() => {
    const home = section.current
    const stage = stageRef.current
    const world1 = world1Ref.current
    const titleWrap = titleWrapRef.current
    const titleMove = titleMoveRef.current
    const titleEl = titleElRef.current
    const overlayWrap = overlayWrapRef.current
    const fadeVeil = fadeVeilRef.current
    if (!home || !stage || !world1 || !titleWrap || !titleMove || !titleEl) return

    const activeMotion = motion && getMotionEnabled()
    const qa = new URLSearchParams(location.search).get('qa') === '1'
    let mob = false
    let vw = 0
    let vh = 0
    let track = 1
    let w1 = { w: 1440, h: 810 }
    let focalShiftPx = 0
    let hiddenDelta = 220
    let dxBuildingInW1 = 0
    let dyBuildingInW1 = 0

    let lastY = -1
    let lastTitleP = -1
    let lastZoomU = -1
    let lastOverlayA = -1
    let lastVeilA = -1
    let lastW1Hidden = false

    const glow = activeMotion && canvasRef.current
      ? createTitleGlow({
          container: titleMove,
          visualCanvas: canvasRef.current,
          getWorldEl: () => world1Ref.current,
          getMaskUrl: () => (mob ? HERO_MEDIA.m.skyMask : HERO_MEDIA.d.skyMask),
        })
      : null

    function layoutHero() {
      vw = stage!.clientWidth || window.innerWidth
      vh = stage!.clientHeight || window.innerHeight
      mob = vw / Math.max(1, vh) <= 0.8
      const ar = mob ? MOBILE_AR : DESKTOP_AR
      w1 = computeCoverSize(vw, vh, ar)

      world1!.style.width = `${w1.w}px`
      world1!.style.height = `${w1.h}px`

      // Subtle ultrawide vertical bias on desktop so roof stays framed cleanly
      const aspectRatio = vw / Math.max(1, vh)
      const focalFrac = !mob && aspectRatio > ar + 0.15 ? Math.min(0.08, (w1.h - vh) / (2 * w1.h)) : 0
      focalShiftPx = focalFrac * w1.h

      // Size display headline to fit cleanly in sky above the real building roof
      const lines = mob && vw < 600 ? ['NNRG', 'TECH FEST', '2027'] : ['NNRG', 'TECH FEST 2027']
      const widestLine = lines.reduce((a, b) => (a.length >= b.length ? a : b))
      let emRatio = widestLine === 'TECH FEST 2027' ? 8.15 : 5.6
      let capRatio = 0.72
      if (cachedMeasureCtx === undefined) {
        cachedMeasureCtx = document.createElement('canvas').getContext('2d')
      }
      const meas = cachedMeasureCtx
      if (meas) {
        meas.letterSpacing = '-1.5px'
        meas.font = '400 100px "Archivo Black", "Arial Black", sans-serif'
        const wm = meas.measureText(widestLine)
        if (wm.width > 50) emRatio = wm.width / 100
        const hm = meas.measureText('H')
        if (hm.actualBoundingBoxAscent > 20) capRatio = hm.actualBoundingBoxAscent / 100
      }

      const a = mob ? anchorsData.mobile : anchorsData.desktop
      const roofYNorm = mob ? a.signTopY / a.master.h : a.mainRoofY / a.master.h
      const roofYWorld = roofYNorm * w1.h
      const headerH = document.querySelector('header')?.offsetHeight ?? (mob ? 64 : 72)
      const topGap = mob ? 14 : 18
      const minTopInWorld = headerH + topGap - ((vh - w1.h) / 2 + focalShiftPx)
      const available = roofYWorld - minTopInWorld - (mob ? 10 : 14)
      // Leave enough side margin so the full headline stays cleanly inside viewport edges even at MAX_ZOOM.
      const targetW = vw * (mob ? 0.8 : 0.76)
      const fontSize = Math.min(
        targetW / emRatio,
        Math.max(22, available / (lines.length * 0.88)),
      )
      const capPx = fontSize * capRatio
      titleEl!.style.fontSize = `${fontSize}px`

      const lastLine = titleEl!.querySelector<HTMLElement>('[data-title-line]:last-child')
      const lineTop = lastLine?.offsetTop ?? (lines.length - 1) * fontSize * 0.84
      const baseline = lineTop + capPx
      // Lift the risen headline slightly higher above the building roof so letters stay clear & crisp,
      // while clamping below the fixed header for breathing room across narrow, landscape, and ultrawide screens.
      const desiredRestTop = roofYWorld - capPx * (mob ? 0.08 : 0.14) - baseline
      const restTop = Math.max(minTopInWorld, desiredRestTop)
      titleWrap!.style.top = `${restTop}px`

      // Hidden start: top of title sits cleanly below lowest visible sky edge behind building roof
      const lowestSkyNorm = mob
        ? (anchorsData.mobile.mainRoofY + 48) / anchorsData.mobile.master.h
        : (anchorsData.desktop.engPharmGapSkyBottomY + 30) / anchorsData.desktop.master.h
      hiddenDelta = Math.max(capPx * 2.1, lowestSkyNorm * w1.h - restTop + 26)

      // Center of the main building entrance for gentle zoom focus
      const bx = (a.portico.colLeftOuter + a.portico.colRightOuter) / 2 / a.master.w
      const by = (a.portico.canopyTop + a.portico.stepsBottom) / 2 / a.master.h
      dxBuildingInW1 = (bx - 0.5) * w1.w
      dyBuildingInW1 = (by - 0.5) * w1.h

      track = Math.max(1, home!.offsetHeight - vh)

      if (!activeMotion) {
        // Static / Motion Off: full composed campus photo with title cleanly visible above the roof
        world1!.style.transform = `translate3d(-50%, calc(-50% + ${focalShiftPx}px), 0) scale(1)`
        titleMove!.style.transform = 'translate3d(0, 0, 0)'
        titleMove!.style.opacity = '1'
        if (overlayWrap) {
          overlayWrap.style.opacity = '1'
          overlayWrap.style.visibility = 'visible'
        }
        if (fadeVeil) fadeVeil.style.opacity = '0'
        world1!.style.visibility = 'visible'
        return
      }

      lastY = lastTitleP = lastZoomU = lastOverlayA = lastVeilA = -1
      lastW1Hidden = false
      world1!.style.visibility = 'visible'
      paint()
      glow?.markDirty()
    }

    function paint() {
      if (!activeMotion) return
      const y = Math.max(0, Math.min(window.scrollY, track + vh))
      if (lastY === y) return
      lastY = y
      const p = Math.min(1, y / track)

      // 1. Title emerges smoothly from behind the real building roof (p: 0 -> 0.42)
      //    and STAYS RISEN (y = 0) on all forward progression — never dips back down.
      const titleP = ramp(p, 0.0, 0.42)
      if (titleP !== lastTitleP) {
        lastTitleP = titleP
        const riseEase = easeOutCubic(titleP)
        const ty = hiddenDelta * (1 - riseEase)
        titleMove!.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`
        titleMove!.style.opacity = String(ease(ramp(titleP, 0, 0.24)))
      }

      // 2. Very slight smooth zoom (~1.13x) toward the building on that SAME wide campus photo (p: 0.26 -> 1.0)
      const zoomU = ramp(p, 0.26, 1.0)
      if (zoomU !== lastZoomU) {
        lastZoomU = zoomU
        const z = ease(zoomU)
        const S = 1 + (MAX_ZOOM - 1) * z
        const w1T = clampToCover(
          vw,
          vh,
          w1.w,
          w1.h,
          S,
          -dxBuildingInW1 * (S - 1) * 0.5,
          -dyBuildingInW1 * (S - 1) * 0.85,
        )
        const focalNow = focalShiftPx * (1 - z * 0.35)
        world1!.style.transform = `translate3d(calc(-50% + ${w1T.x.toFixed(2)}px), calc(-50% + ${(w1T.y + focalNow).toFixed(2)}px), 0) scale(${w1T.scale.toFixed(5)})`
      }

      // 3. Centered overlay fades cleanly before handoff into Events (p: 0.56 -> 0.82)
      const overlayA = 1 - ease(ramp(p, 0.56, 0.82))
      if (overlayWrap && overlayA !== lastOverlayA) {
        lastOverlayA = overlayA
        overlayWrap.style.opacity = overlayA.toFixed(4)
        overlayWrap.style.visibility = overlayA <= 0.01 ? 'hidden' : 'visible'
      }

      // 4. Simple seamless single-veil dissolve into Events (avoids expensive ancestor opacity on sticky stage)
      const veilA = ease(ramp(p, 0.72, 1.0))
      if (fadeVeil && veilA !== lastVeilA) {
        lastVeilA = veilA
        fadeVeil.style.opacity = veilA.toFixed(4)
        const hideW1 = veilA >= 0.999
        if (hideW1 !== lastW1Hidden) {
          lastW1Hidden = hideW1
          world1!.style.visibility = hideW1 ? 'hidden' : 'visible'
        }
      }

      // Keep stars + cursor glints + proximity glow alive while title is visible on rise, slight zoom, and return
      const titleStillVisible = titleP > 0.05 && veilA < 0.95
      glow?.setRevealed(titleStillVisible)

      if (qa) {
        Object.assign(window, {
          __nnrgProgress: p,
          __nnrgTitleY: hiddenDelta * (1 - easeOutCubic(titleP)),
          __nnrgZoom: 1 + (MAX_ZOOM - 1) * ease(zoomU),
        })
      }
    }

    const observer = new ResizeObserver(layoutHero)
    observer.observe(home)
    observer.observe(stage)
    layoutHero()
    const onFonts = () => layoutHero()
    void document.fonts?.ready.then(onFonts)

    if (activeMotion) {
      window.addEventListener('scroll', paint, { passive: true })
    }

    return () => {
      observer.disconnect()
      if (activeMotion) {
        window.removeEventListener('scroll', paint)
      }
      glow?.destroy()
      for (const el of [world1, titleMove, overlayWrap, fadeVeil, stage]) {
        if (!el) continue
        el.style.removeProperty('transform')
        el.style.removeProperty('opacity')
        el.style.removeProperty('visibility')
      }
    }
  }, [motion, narrow])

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
                <h1 ref={titleElRef} aria-label="NNRG TECH FEST 2027" className="flex flex-col items-center">
                  {(narrow ? ['NNRG', 'TECH FEST', '2027'] : ['NNRG', 'TECH FEST 2027']).map((line) => (
                    <span key={line} data-title-line="" className="nnrg-title-line">
                      {line}
                      <i aria-hidden className="inline-block w-0" />
                    </span>
                  ))}
                </h1>
                <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Simple seamless theme-matched dissolve into Events */}
        <div ref={fadeVeilRef} aria-hidden="true" className="hero-fade-veil pointer-events-none" style={{ opacity: 0 }} />

        <div ref={overlayWrapRef} className="hero-overlay-wrap">
          <HeroOverlay onExplore={explore} />
        </div>
      </div>
    </section>
  )
}
