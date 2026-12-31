import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@/lib/glassReady'
import { getMotionEnabled, useMotionEnabled } from '@/state/motion'
import anchorsData from './anchors.json'
import { HERO_MEDIA, landscape, portrait } from './heroImages'
import { HeroOverlay } from './HeroOverlay'
import { createTitleGlow } from './titleGlow'
import { useExploreEvents } from './useExploreEvents'

const DESKTOP_AR = anchorsData.desktop.master.w / anchorsData.desktop.master.h
const MOBILE_AR = anchorsData.mobile.master.w / anchorsData.mobile.master.h

// Measured normalized x-centers of the four white portico columns in portico-{d,m}
const PILLAR_AXES = {
  d: [0.2966, 0.3474, 0.6466, 0.7034] as const,
  m: [0.2241, 0.3005, 0.6977, 0.7759] as const,
}

// Stagger order: inner columns lead, outer columns follow
const BLADE_STAGGER = [0.032, 0.0, 0.0, 0.032] as const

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

function frameRect(
  vw: number,
  vh: number,
  worldW: number,
  worldH: number,
  rect: { x: number; y: number; w: number; h: number },
  master: { w: number; h: number },
  fillFraction: number,
) {
  const rx = (rect.x / master.w) * worldW
  const ry = (rect.y / master.h) * worldH
  const rw = (rect.w / master.w) * worldW
  const rh = (rect.h / master.h) * worldH
  const sx = (vw * fillFraction) / rw
  const sy = (vh * fillFraction) / rh
  const scale = Math.min(sx, sy)
  const cx = rx + rw / 2
  const cy = ry + rh / 2
  return {
    scale,
    x: -(cx - worldW / 2) * scale,
    y: -(cy - worldH / 2) * scale,
  }
}

export function HeroScene() {
  const motion = useMotionEnabled()
  const narrow = useMediaQuery(`${portrait} and (width < 600px)`)
  const [loadPortico, setLoadPortico] = useState(false)
  const section = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const world1Ref = useRef<HTMLDivElement>(null)
  const world2Ref = useRef<HTMLDivElement>(null)
  const titleWrapRef = useRef<HTMLDivElement>(null)
  const titleMoveRef = useRef<HTMLDivElement>(null)
  const titleElRef = useRef<HTMLHeadingElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayWrapRef = useRef<HTMLDivElement>(null)
  const bladesRef = useRef<HTMLDivElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const explore = useExploreEvents()

  // Defer loading the high-detail portico closeup until after campus:ready (0 KB in Motion Off / static)
  useEffect(() => {
    if (!motion || loadPortico) return
    if (
      typeof document === 'undefined' ||
      !document.documentElement.hasAttribute('data-campus-loading') ||
      window.scrollY > 0 ||
      Boolean(window.location.hash)
    ) {
      const id = requestAnimationFrame(() => setLoadPortico(true))
      return () => cancelAnimationFrame(id)
    }
    const onReady = () => setLoadPortico(true)
    window.addEventListener('campus:ready', onReady, { once: true })
    return () => window.removeEventListener('campus:ready', onReady)
  }, [motion, loadPortico])

  // Responsive world + headline sizing (runs in BOTH Motion On and Motion Off so static hero frames cleanly)
  useLayoutEffect(() => {
    const home = section.current
    const stage = stageRef.current
    const world1 = world1Ref.current
    const world2 = world2Ref.current
    const titleWrap = titleWrapRef.current
    const titleMove = titleMoveRef.current
    const titleEl = titleElRef.current
    const overlayWrap = overlayWrapRef.current
    const bladesHost = bladesRef.current
    const veil = veilRef.current
    if (!home || !stage || !world1 || !titleWrap || !titleMove || !titleEl) return

    const activeMotion = motion && getMotionEnabled()
    const qa = new URLSearchParams(location.search).get('qa') === '1'
    let mob = false
    let vw = 0
    let vh = 0
    let track = 1
    let w1 = { w: 1440, h: 810 }
    let w2 = { w: 1440, h: 810 }
    let focalShiftPx = 0
    let hiddenDelta = 220
    let rMatch = 4.4
    let sTotal = 6.8
    let dxPorticoInW1 = 0
    let dyPorticoInW1 = 0
    let dxW2InW1 = 0
    let dyW2InW1 = 0
    let bladeXs = [0.24, 0.34, 0.66, 0.76]
    let bladeHalfW = 200

    let lastY = -1
    let lastTitleP = -1
    let lastZoomU = -1
    let lastOverlayA = -1
    let lastBladeP = -1
    let lastLeave = -1
    let lastW2Feathered = false
    let lastW1Hidden = false
    let lastW2Hidden = false

    const glow = activeMotion && canvasRef.current
      ? createTitleGlow({
          container: titleMove,
          visualCanvas: canvasRef.current,
          getWorldEl: () => world1Ref.current,
          getMaskUrl: () => (mob ? HERO_MEDIA.m.skyMask : HERO_MEDIA.d.skyMask),
        })
      : null

    const blades = bladesHost
      ? Array.from(bladesHost.querySelectorAll<HTMLElement>('[data-portal-blade]'))
      : []

    function layoutHero() {
      vw = stage!.clientWidth || window.innerWidth
      vh = stage!.clientHeight || window.innerHeight
      mob = vw / Math.max(1, vh) <= 0.8
      const ar = mob ? MOBILE_AR : DESKTOP_AR
      w1 = computeCoverSize(vw, vh, ar)
      w2 = computeCoverSize(vw, vh, ar)

      world1!.style.width = `${w1.w}px`
      world1!.style.height = `${w1.h}px`
      if (world2) {
        world2.style.width = `${w2.w}px`
        world2.style.height = `${w2.h}px`
      }

      // Subtle ultrawide vertical bias on desktop so roof stays framed cleanly
      const aspectRatio = vw / Math.max(1, vh)
      const focalFrac = !mob && aspectRatio > ar + 0.15 ? Math.min(0.08, (w1.h - vh) / (2 * w1.h)) : 0
      focalShiftPx = focalFrac * w1.h

      // Size display headline to fit cleanly in sky above the real building roof
      const lines = mob && vw < 600 ? ['NNRG', 'TECH FEST', '2027'] : ['NNRG', 'TECH FEST 2027']
      const widestLine = lines.reduce((a, b) => (a.length >= b.length ? a : b))
      let emRatio = widestLine === 'TECH FEST 2027' ? 8.15 : 5.6
      let capRatio = 0.72
      const meas = document.createElement('canvas').getContext('2d')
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
      const available = (vh - w1.h) / 2 + focalShiftPx + roofYWorld - headerH - 12
      const targetW = vw * (mob ? 0.91 : 0.88)
      const fontSize = Math.min(
        targetW / emRatio,
        Math.max(22, available / (lines.length * 0.86)),
      )
      const capPx = fontSize * capRatio
      titleEl!.style.fontSize = `${fontSize}px`

      const lastLine = titleEl!.querySelector<HTMLElement>('[data-title-line]:last-child')
      const lineTop = lastLine?.offsetTop ?? (lines.length - 1) * fontSize * 0.84
      const baseline = lineTop + capPx
      const restTop = roofYWorld + capPx * (mob ? 0.14 : 0.12) - baseline
      titleWrap!.style.top = `${restTop}px`

      // Hidden start: top of title sits cleanly below lowest visible sky edge behind building fg
      const lowestSkyNorm = mob
        ? (anchorsData.mobile.mainRoofY + 48) / anchorsData.mobile.master.h
        : (anchorsData.desktop.engPharmGapSkyBottomY + 30) / anchorsData.desktop.master.h
      hiddenDelta = Math.max(capPx * 2.1, lowestSkyNorm * w1.h - restTop + 26)

      // Calibrated four-pillar portico zoom targets (World 1 -> World 2)
      const p1Rect = {
        x: a.portico.colLeftOuter,
        y: a.portico.canopyTop,
        w: a.portico.colRightOuter - a.portico.colLeftOuter,
        h: a.portico.stepsBottom - a.portico.canopyTop,
      }
      const p2Rect = {
        x: a.porticoCloseup.colLeftOuter,
        y: a.porticoCloseup.canopyTop,
        w: a.porticoCloseup.colRightOuter - a.porticoCloseup.colLeftOuter,
        h: a.porticoCloseup.stepsBottom - a.porticoCloseup.canopyTop,
      }

      // Exact affine registration from World 2 (portico closeup) into World 1 (full campus)
      const w2InMasterW = a.porticoMaster.w * a.porticoToMaster.scale
      rMatch = a.master.w / w2InMasterW
      const w2CenterInMasterX = a.porticoToMaster.tx + (a.porticoMaster.w / 2) * a.porticoToMaster.scale
      const w2CenterInMasterY = a.porticoToMaster.ty + (a.porticoMaster.h / 2) * a.porticoToMaster.scale
      dxW2InW1 = (w2CenterInMasterX / a.master.w - 0.5) * w1.w
      dyW2InW1 = (w2CenterInMasterY / a.master.h - 0.5) * w1.h

      // Center of the four-pillar portico in World 1 coordinates
      const p1Cx = (p1Rect.x + p1Rect.w / 2) / a.master.w
      const p1Cy = (p1Rect.y + p1Rect.h / 2) / a.master.h
      dxPorticoInW1 = (p1Cx - 0.5) * w1.w
      dyPorticoInW1 = (p1Cy - 0.5) * w1.h

      // Target framing: 4 pillars cleanly command the frame at peak zoom (before blade opening)
      const fillFrac = mob ? 0.84 : 0.76
      const p2MatchRaw = frameRect(vw, vh, w2.w, w2.h, p2Rect, a.porticoMaster, fillFrac)
      const p2EndScale = Math.min(2.05, Math.max(1.36, p2MatchRaw.scale * 1.12))
      sTotal = rMatch * p2EndScale

      // Compute exact end-of-zoom World 2 transform from World 1 registration so
      // the 4 architectural light blades sit pixel-for-pixel on the 4 white columns.
      const w1End = clampToCover(
        vw,
        vh,
        w1.w,
        w1.h,
        sTotal,
        -dxPorticoInW1 * sTotal,
        -dyPorticoInW1 * sTotal,
      )
      const s2End = w1End.scale / rMatch
      const x2End = w1End.x + dxW2InW1 * w1End.scale
      const y2End = w1End.y + dyW2InW1 * w1End.scale
      const w2End = clampToCover(vw, vh, w2.w, w2.h, s2End, x2End, y2End)

      const axes = mob ? PILLAR_AXES.m : PILLAR_AXES.d
      bladeXs = axes.map((nx) => {
        const px = vw / 2 + w2End.x + (nx - 0.5) * w2.w * w2End.scale
        return Math.max(vw * 0.08, Math.min(vw * 0.92, px))
      })
      // Maximum horizontal span any single blade needs so all 4 blades seal the viewport seamlessly
      const gaps = [
        bladeXs[0],
        (bladeXs[1] - bladeXs[0]) / 2,
        (bladeXs[2] - bladeXs[1]) / 2,
        (bladeXs[3] - bladeXs[2]) / 2,
        vw - bladeXs[3],
      ]
      bladeHalfW = Math.max(...gaps) + 28
      blades.forEach((b, idx) => {
        b.style.left = `${bladeXs[idx]}px`
        b.style.width = `${Math.ceil(bladeHalfW * 2)}px`
        b.style.marginLeft = `${-Math.ceil(bladeHalfW)}px`
      })

      track = Math.max(1, home!.offsetHeight - vh)

      if (!activeMotion) {
        // Static / Motion Off: full composed campus photo with title cleanly visible above the roof
        world1!.style.transform = `translate3d(-50%, calc(-50% + ${focalShiftPx}px), 0) scale(1)`
        titleMove!.style.transform = 'translate3d(0, 0, 0)'
        titleMove!.style.opacity = '1'
        if (world2) world2.style.opacity = '0'
        if (overlayWrap) {
          overlayWrap.style.opacity = '1'
          overlayWrap.style.pointerEvents = ''
        }
        if (bladesHost) bladesHost.style.opacity = '0'
        if (veil) veil.style.opacity = '0'
        stage!.style.opacity = '1'
        return
      }

      lastY = lastTitleP = lastZoomU = lastOverlayA = lastBladeP = lastLeave = -1
      lastW1Hidden = lastW2Hidden = false
      world1!.style.visibility = 'visible'
      if (world2) world2.style.visibility = 'visible'
      paint()
      glow?.markDirty()
    }

    function paint() {
      if (!activeMotion) return
      const y = Math.max(0, Math.min(window.scrollY, track + vh))
      if (lastY === y) return
      lastY = y
      const p = y / track

      // 1. Title emerges smoothly from behind the real building roof (p: 0 -> 0.24)
      //    and STAYS RISEN (y = 0) on all forward progression — never dips back down!
      const titleP = ramp(p, 0.0, 0.24)
      if (titleP !== lastTitleP) {
        lastTitleP = titleP
        const riseEase = easeOutCubic(titleP)
        const ty = hiddenDelta * (1 - riseEase)
        titleMove!.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`
        titleMove!.style.opacity = String(ease(ramp(titleP, 0, 0.26)))
      }

      // 2. Continuous unbroken exponential zoom into the 4-pillar portico (p: 0.28 -> 0.80)
      //    Smoothly centers on the 4-pillar portico and stays locked on it through peak zoom.
      const zoomU = ramp(p, 0.28, 0.8)
      let s2Now = 0
      if (zoomU !== lastZoomU) {
        lastZoomU = zoomU
        const S = Math.pow(sTotal, Math.pow(zoomU, 1.06))
        const centerT = Math.min(1, (S - 1) / Math.max(0.001, rMatch - 1))
        const w1T = clampToCover(
          vw,
          vh,
          w1.w,
          w1.h,
          S,
          -dxPorticoInW1 * S * centerT,
          -dyPorticoInW1 * S * centerT,
        )
        const focalNow = focalShiftPx * (1 - centerT)
        world1!.style.transform = `translate3d(calc(-50% + ${w1T.x.toFixed(2)}px), calc(-50% + ${(w1T.y + focalNow).toFixed(2)}px), 0) scale(${w1T.scale.toFixed(5)})`

        if (world2) {
          // Exact affine-matched World 2 projection: zero jump or double-exposed columns!
          // Crossfades early (s2: 0.58 -> 0.84) with a soft outer feather until full coverage.
          const s2 = w1T.scale / rMatch
          s2Now = s2
          const w2Alpha = ease(ramp(s2, 0.58, 0.84))
          const hideW1 = w2Alpha >= 0.999 && s2 >= 1.02
          if (hideW1 !== lastW1Hidden) {
            lastW1Hidden = hideW1
            world1!.style.visibility = hideW1 ? 'hidden' : 'visible'
          }
          if (w2Alpha > 0.001) {
            const rawX2 = w1T.x + dxW2InW1 * w1T.scale
            const rawY2 = w1T.y + focalNow + dyW2InW1 * w1T.scale
            const w2T = s2 >= 1 ? clampToCover(vw, vh, w2.w, w2.h, s2, rawX2, rawY2) : { scale: s2, x: rawX2, y: rawY2 }
            const feathered = s2 < 1.02
            if (feathered !== lastW2Feathered) {
              lastW2Feathered = feathered
              world2.classList.toggle('hero-world-2-feathered', feathered)
            }
            world2.style.opacity = w2Alpha.toFixed(4)
            world2.style.transform = `translate3d(calc(-50% + ${w2T.x.toFixed(2)}px), calc(-50% + ${w2T.y.toFixed(2)}px), 0) scale(${w2T.scale.toFixed(5)})`
          } else {
            world2.style.opacity = '0'
          }
        }
      } else {
        s2Now = Math.pow(sTotal, Math.pow(zoomU, 1.06)) / rMatch
      }

      // 3. Overlay fades cleanly as the portico approaches (p: 0.34 -> 0.50)
      const overlayA = 1 - ease(ramp(p, 0.34, 0.5))
      if (overlayWrap && overlayA !== lastOverlayA) {
        lastOverlayA = overlayA
        overlayWrap.style.opacity = overlayA.toFixed(4)
        overlayWrap.style.visibility = overlayA <= 0.01 ? 'hidden' : 'visible'
      }

      // 4. Four slim architectural light blades along the 4 pillar axes open into Events (p: 0.72 -> 0.98)
      const bladeP = ramp(p, 0.72, 0.98)
      if (bladesHost && bladeP !== lastBladeP) {
        lastBladeP = bladeP
        if (bladeP <= 0.001) {
          bladesHost.style.opacity = '0'
          if (veil) veil.style.opacity = '0'
          if (world2 && lastW2Hidden) {
            lastW2Hidden = false
            world2.style.visibility = 'visible'
          }
        } else {
          bladesHost.style.opacity = '1'
          for (let i = 0; i < blades.length; i++) {
            const b = blades[i]
            const delay = BLADE_STAGGER[i] ?? 0
            const ignite = ease(ramp(bladeP, delay, 0.24 + delay))
            const open = ease(ramp(bladeP, 0.22 + delay, 0.86 + delay))
            const scaleY = 0.22 + 0.78 * ignite
            const scaleX = 0.012 + 0.988 * open
            b.style.opacity = ignite.toFixed(4)
            b.style.transform = `scale3d(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}, 1)`
          }
          if (veil) {
            const veilA = ease(ramp(bladeP, 0.68, 0.98))
            veil.style.opacity = veilA.toFixed(4)
            if (world2) {
              const hideW2 = veilA >= 0.999
              if (hideW2 !== lastW2Hidden) {
                lastW2Hidden = hideW2
                world2.style.visibility = hideW2 ? 'hidden' : 'visible'
              }
            }
          }
        }
      }

      // 5. Sticky stage exit fade once past track into Events
      const leave = ramp(y - track, 0, vh)
      if (leave !== lastLeave) {
        lastLeave = leave
        stage!.style.opacity = String(1 - ease(leave))
      }

      // Keep stars + cursor glints alive whenever title is risen and visible before portico takeover
      const titleStillVisible = titleP > 0.05 && s2Now < 0.92 && leave < 1
      glow?.setRevealed(titleStillVisible)

      if (qa) {
        Object.assign(window, {
          __nnrgProgress: Math.min(1, p),
          __nnrgTitleY: hiddenDelta * (1 - easeOutCubic(titleP)),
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
      for (const el of [world1, world2, titleMove, overlayWrap, bladesHost, veil, stage, ...blades]) {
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
        {/* World 1: Full composed NNRG campus photo at rest + rising title behind real roof */}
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

        {/* World 2: High-detail four-pillar portico closeup (picture deferred after startup in Motion On only) */}
        <div ref={world2Ref} className="hero-world hero-world-2 pointer-events-none" style={{ opacity: 0 }}>
          {motion && loadPortico && (
            <picture data-hero-portico="" className="hero-photo">
              <source
                media={portrait}
                type="image/avif"
                srcSet={HERO_MEDIA.m.porticoAvif}
                sizes={HERO_MEDIA.m.porticoSizes}
              />
              <source
                media={portrait}
                type="image/webp"
                srcSet={HERO_MEDIA.m.porticoWebp}
                sizes={HERO_MEDIA.m.porticoSizes}
              />
              <source
                media={landscape}
                type="image/avif"
                srcSet={HERO_MEDIA.d.porticoAvif}
                sizes={HERO_MEDIA.d.porticoSizes}
              />
              <source
                media={landscape}
                type="image/webp"
                srcSet={HERO_MEDIA.d.porticoWebp}
                sizes={HERO_MEDIA.d.porticoSizes}
              />
              <img
                src={HERO_MEDIA.d.porticoSrc}
                decoding="async"
                fetchPriority="auto"
                onLoad={(e) => {
                  void e.currentTarget.decode?.().catch(() => {})
                }}
                alt=""
                aria-hidden="true"
                className="block h-full w-full object-cover"
              />
            </picture>
          )}
        </div>

        {/* Architectural 4-pillar light blades transitioning smoothly into Events */}
        <div ref={bladesRef} aria-hidden="true" className="hero-portal-blades pointer-events-none" style={{ opacity: 0 }}>
          <span className="hero-portal-blade" data-portal-blade="0" />
          <span className="hero-portal-blade" data-portal-blade="1" />
          <span className="hero-portal-blade" data-portal-blade="2" />
          <span className="hero-portal-blade" data-portal-blade="3" />
        </div>
        <div ref={veilRef} aria-hidden="true" className="hero-portal-veil pointer-events-none" style={{ opacity: 0 }} />

        <div ref={overlayWrapRef} className="hero-overlay-wrap">
          <HeroOverlay onExplore={explore} />
        </div>
      </div>
    </section>
  )
}
