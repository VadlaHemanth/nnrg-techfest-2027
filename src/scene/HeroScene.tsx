import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import anchorsData from './anchors.json'
import { HeroOverlay } from './HeroOverlay'
import { useExploreEvents } from './useExploreEvents'
import {
  getSceneProgress,
  SCENE_BANDS,
  setHeroPinned,
  setSceneProgress,
  subscribeSceneProgress,
} from './sceneStore'
import { createTitleGlow, type TitleGlowController } from './titleGlow'
import { getMotionEnabled, pauseForPerformance, useMotionEnabled } from '@/state/motion'
import { setFxDegraded, useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

const DESKTOP_AR = anchorsData.desktop.master.w / anchorsData.desktop.master.h
const MOBILE_AR = anchorsData.mobile.master.w / anchorsData.mobile.master.h

interface GateMeta {
  rect: { x: number; y: number; w: number; h: number }
  norm: { x: number; y: number; w: number; h: number; halfW: number; rightW: number }
}

const DESKTOP_GATE: GateMeta = {
  rect: anchorsData.desktop.porticoCloseup.gate,
  norm: {
    x: anchorsData.desktop.porticoCloseup.gate.x / anchorsData.desktop.porticoMaster.w,
    y: anchorsData.desktop.porticoCloseup.gate.y / anchorsData.desktop.porticoMaster.h,
    w: anchorsData.desktop.porticoCloseup.gate.w / anchorsData.desktop.porticoMaster.w,
    h: anchorsData.desktop.porticoCloseup.gate.h / anchorsData.desktop.porticoMaster.h,
    halfW: Math.floor(anchorsData.desktop.porticoCloseup.gate.w / 2) / anchorsData.desktop.porticoMaster.w,
    rightW:
      (anchorsData.desktop.porticoCloseup.gate.w -
        Math.floor(anchorsData.desktop.porticoCloseup.gate.w / 2)) /
      anchorsData.desktop.porticoMaster.w,
  },
}

const MOBILE_GATE: GateMeta = {
  rect: anchorsData.mobile.porticoCloseup.gate,
  norm: {
    x: anchorsData.mobile.porticoCloseup.gate.x / anchorsData.mobile.porticoMaster.w,
    y: anchorsData.mobile.porticoCloseup.gate.y / anchorsData.mobile.porticoMaster.h,
    w: anchorsData.mobile.porticoCloseup.gate.w / anchorsData.mobile.porticoMaster.w,
    h: anchorsData.mobile.porticoCloseup.gate.h / anchorsData.mobile.porticoMaster.h,
    halfW: Math.floor(anchorsData.mobile.porticoCloseup.gate.w / 2) / anchorsData.mobile.porticoMaster.w,
    rightW:
      (anchorsData.mobile.porticoCloseup.gate.w -
        Math.floor(anchorsData.mobile.porticoCloseup.gate.w / 2)) /
      anchorsData.mobile.porticoMaster.w,
  },
}

function computeCoverSize(vw: number, vh: number, ar: number) {
  const w = Math.max(vw, vh * ar)
  const h = w / ar
  return { w, h }
}

/**
 * Compute world transform (scale, tx, ty in px) that maps a given normalized
 * rect/point in the image so a target viewport rect fits centered cleanly.
 */
function frameImageRectToViewport(
  vw: number,
  vh: number,
  worldW: number,
  worldH: number,
  imgRect: { x: number; y: number; w: number; h: number },
  imgSize: { w: number; h: number },
  mode: 'cover' | 'contain-pad',
  pad = 1,
) {
  const rx = (imgRect.x / imgSize.w) * worldW
  const ry = (imgRect.y / imgSize.h) * worldH
  const rw = (imgRect.w / imgSize.w) * worldW
  const rh = (imgRect.h / imgSize.h) * worldH
  const sx = vw / rw
  const sy = vh / rh
  const scale = mode === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy) * pad
  const cx = rx + rw / 2
  const cy = ry + rh / 2
  // World origin is centered at (worldW/2, worldH/2) and placed at (vw/2, vh/2)
  const tx = -(cx - worldW / 2) * scale
  const ty = -(cy - worldH / 2) * scale
  return { scale, x: tx, y: ty }
}

export function HeroScene() {
  const motionOn = useMotionEnabled()
  const fx = useFxMode()
  const [runtime, setRuntime] = useState<typeof import('./cameraRuntime') | null>(null)
  const cameraReady = useRef(false)
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const world1Ref = useRef<HTMLDivElement>(null)
  const world2Ref = useRef<HTMLDivElement>(null)
  const fgRef = useRef<HTMLDivElement>(null)
  const titleWrapRef = useRef<HTMLDivElement>(null)
  const titleMoveRef = useRef<HTMLDivElement>(null)
  const titleElRef = useRef<HTMLHeadingElement>(null)
  const glowCanvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const gateLeftRef = useRef<HTMLImageElement>(null)
  const gateRightRef = useRef<HTMLImageElement>(null)
  const gateVoidRef = useRef<HTMLDivElement>(null)
  const thresholdVeilRef = useRef<HTMLDivElement>(null)
  const glowCtrlRef = useRef<TitleGlowController | null>(null)
  const viewportRef = useRef('')

  const [isMobile, setIsMobile] = useState(false)
  const [narrowMobile, setNarrowMobile] = useState(false)
  const [sectionHeightPx, setSectionHeightPx] = useState<number | null>(null)
  const titleHiddenDeltaRef = useRef<number>(190)
  const [sceneError, setSceneError] = useState<string | null>(null)
  const [sceneKey, setSceneKey] = useState(0)
  const [tlReadyTick, setTlReadyTick] = useState(0)
  const [world2Ready, setWorld2Ready] = useState(false)
  const [porticoLoaded, setPorticoLoaded] = useState(false)
  const [showBackup, setShowBackup] = useState(false)
  const explore = useExploreEvents(cameraReady, () => setWorld2Ready(true), Boolean(sceneError))

  useEffect(() => {
    if (!motionOn || !getMotionEnabled() || sceneError || runtime) return
    let cancelled = false
    import('./cameraRuntime').then(
      module => { if (!cancelled) setRuntime(module) },
      () => { if (!cancelled) pauseForPerformance() },
    )
    return () => { cancelled = true }
  }, [motionOn, runtime, sceneError])

  // Defer portico & gate media until first scroll or 1s idle so mobile LCP gets 100% bandwidth
  useEffect(() => {
    if (!motionOn || !getMotionEnabled() || world2Ready || sceneError) return
    let done = false
    const activate = () => {
      if (done) return
      done = true
      setWorld2Ready(true)
      window.removeEventListener('scroll', activate)
      window.clearTimeout(timer)
    }
    const timer = window.setTimeout(activate, 1000)
    window.addEventListener('scroll', activate, { passive: true, once: true })
    return () => {
      done = true
      window.clearTimeout(timer)
      window.removeEventListener('scroll', activate)
    }
  }, [world2Ready, motionOn, sceneError])

  // Measure viewport orientation and font metrics safely on client
  useLayoutEffect(() => {
    let mounted = true
    const measure = () => {
      if (!mounted) return
      const vw = window.innerWidth
      const vh = window.innerHeight
      const mob = vw / vh <= 0.8
      setIsMobile(mob)
      setNarrowMobile(vw < 600)
      setSectionHeightPx(Math.round(vh * (mob ? 5.2 : 6.0)))

      const stage = stageRef.current
      if (stage) {
        stage.style.setProperty('--stage-h', `${vh}px`)
      }

      const world = world1Ref.current
      const titleWrap = titleWrapRef.current
      const titleEl = titleElRef.current
      if (!world || !titleWrap || !titleEl) return

      const ar = mob ? MOBILE_AR : DESKTOP_AR
      const { w: worldW, h: worldH } = computeCoverSize(vw, vh, ar)
      world.style.width = `${worldW}px`
      world.style.height = `${worldH}px`
      world.style.setProperty('--ar', String(ar))

      // Subtle ultrawide vertical bias so roof sits ~40–44% down and road stays visible
      const aspectRatio = vw / vh
      const focalShiftPct =
        !mob && aspectRatio > ar + 0.15 ? 100 * Math.min(0.09, (worldH - vh) / (2 * worldH)) : 0
      world.style.setProperty('--focal-shift', `${focalShiftPct}%`)

      // Measure Archivo Black text width to size headline dynamically
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      const lines = mob && vw < 600 ? ['NNRG', 'TECH FEST', '2027'] : ['NNRG', 'TECH FEST 2027']
      const widestLine = lines.reduce((a, b) => (a.length >= b.length ? a : b))
      let emRatio = widestLine === 'TECH FEST 2027' ? 8.15 : 5.6
      let capRatio = 0.72
      let yearCap = 0.72
      let yearDescent = 0
      if (ctx) {
        ctx.letterSpacing = '-1.5px'
        ctx.font = '400 100px "Archivo Black", "Arial Black", sans-serif'
        const wm = ctx.measureText(widestLine)
        if (wm.width > 50) emRatio = wm.width / 100
        const hm = ctx.measureText('H')
        const digits = ctx.measureText('2027')
        if (digits.actualBoundingBoxAscent > 20) {
          yearCap = (digits.actualBoundingBoxAscent + digits.actualBoundingBoxDescent) / 100
          yearDescent = digits.actualBoundingBoxDescent / 100
        }
        if (hm.actualBoundingBoxAscent > 20) capRatio = hm.actualBoundingBoxAscent / 100
      }

      const targetW = vw * (mob ? 0.91 : 0.89)
      const roofYNorm = mob
        ? anchorsData.mobile.signTopY / anchorsData.mobile.master.h
        : anchorsData.desktop.mainRoofY / anchorsData.desktop.master.h
      const roofYWorld = roofYNorm * worldH
      const available =
        (vh - worldH) / 2 +
        (worldH * focalShiftPct) / 100 +
        roofYWorld -
        (document.querySelector('header')?.offsetHeight ?? 72) -
        12
      const fontSize = Math.min(targetW / emRatio, Math.max(22, available / (lines.length * 0.84 - 0.12)))
      const capPx = fontSize * capRatio
      titleEl.style.fontSize = `${fontSize}px`
      // The inline baseline marker shares Archivo's real line box, including after font swap.
      const last = titleEl.querySelector<HTMLElement>('[data-title-line]:last-child')
      const marker = last?.lastElementChild as HTMLElement | null
      const baseline = (lines.length - 1) * fontSize * 0.84 + (marker?.offsetTop ?? capPx)
      const restTop = roofYWorld + capPx * (mob ? 0.13 : 0.14) - baseline
      titleWrap.style.setProperty('--title-top', `${restTop}px`)
      if (mob && vw < 600) {
        // Position the ink against the main roof. The sign rises above it in the real mask.
        const roof = (anchorsData.mobile.mainRoofY / anchorsData.mobile.master.h) * worldH
        const yearBottom = roof + 0.2 * yearCap * fontSize
        titleEl.style.setProperty('--year-offset', `${yearBottom - restTop - baseline - yearDescent * fontSize}px`)
      }

      // Hidden start: top of title sits cleanly below lowest sky pixel across its x-span
      const lowestSkyNorm = mob
        ? (anchorsData.mobile.mainRoofY + 45) / anchorsData.mobile.master.h
        : (anchorsData.desktop.engPharmGapSkyBottomY + 28) / anchorsData.desktop.master.h
      const hiddenTop = lowestSkyNorm * worldH
      const delta = Math.max(capPx * 1.8, hiddenTop - restTop + 20)
      titleHiddenDeltaRef.current = delta
      const key = [vw, vh, Math.round(delta)].join('-')
      if (viewportRef.current !== key) {
        viewportRef.current = key
        setTlReadyTick((t) => t + 1)
      }

      requestAnimationFrame(() => {
        glowCtrlRef.current?.rebuildGeometry()
      })
    }

    measure()
    const headline = '400 100px "Archivo Black"'
    if (document.fonts && !document.fonts.check(headline)) {
      document.fonts.load(headline).then(measure).catch(() => {})
    }
    const onResize = () => {
      measure()
      runtime?.ScrollTrigger.refresh()
    }
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('orientationchange', onResize, { passive: true })
    return () => {
      mounted = false
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [sceneKey, isMobile, narrowMobile, runtime])

  // Pointer-only ink glint controller (desktop fine pointer only, deferred past LCP)
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!motionOn || !getMotionEnabled() || sceneError || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const container = titleMoveRef.current
    const canvas = glowCanvasRef.current
    const titleEl = titleElRef.current
    const worldEl = world1Ref.current
    if (!container || !canvas || !titleEl || !worldEl || tlReadyTick === 0) return

    let destroyed = false
    let started = false
    let timer = 0
    let unsubProgress: (() => void) | null = null

    const start = () => {
      if (destroyed || started) return
      started = true
      if (timer) window.clearTimeout(timer)
      unsubProgress?.()
      unsubProgress = null
      const ctrl = createTitleGlow({
        container,
        visualCanvas: canvas,
        titleEl,
        maskUrl: isMobile ? '/media/campus-m-sky-mask.png' : '/media/campus-d-sky-mask.png',
        getWorldRect: () => worldEl.getBoundingClientRect(),
      })
      glowCtrlRef.current = ctrl
    }

    if (getSceneProgress() >= 0.15) {
      start()
    } else {
      unsubProgress = subscribeSceneProgress((p) => {
        if (p >= 0.15) start()
      })
      timer = window.setTimeout(start, 600)
    }

    return () => {
      destroyed = true
      if (timer) window.clearTimeout(timer)
      unsubProgress?.()
      glowCtrlRef.current?.destroy()
      glowCtrlRef.current = null
    }
  }, [isMobile, narrowMobile, tlReadyTick, sceneKey, motionOn, sceneError])

  // Single scoped, reversible GSAP ScrollTrigger campus timeline
  useLayoutEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const world1 = world1Ref.current
    const world2 = world2Ref.current
    const fg = fgRef.current
    const titleMove = titleMoveRef.current
    const overlay = overlayRef.current
    const gateLeft = gateLeftRef.current
    const gateRight = gateRightRef.current
    const gateVoid = gateVoidRef.current
    const thresholdVeil = thresholdVeilRef.current

    // The layout effect above supplies the actual title offset. Building before
    // the first measurement would immediately revert and rebuild this timeline.
    if (!tlReadyTick || !section || !stage || !world1 || !world2 || !titleMove) return

    cameraReady.current = false
    if (!motionOn || !getMotionEnabled() || sceneError || !runtime) {
      setHeroPinned(false)
      setSceneProgress(motionOn && !sceneError ? 0 : 0.42)
      return
    }
    const { gsap, ScrollTrigger } = runtime
    ScrollTrigger.config({ ignoreMobileResize: true })
    const mm = gsap.matchMedia()
    mm.add(
      {
        isDesktop: '(min-aspect-ratio: 4/5)',
        isMob: '(max-aspect-ratio: 4/5)',
        reduce: '(prefers-reduced-motion: reduce)',
      },
      (context) => {
        const { isMob, reduce } = context.conditions ?? {}
        if (reduce) {
          setHeroPinned(false)
          setSceneProgress(0.42)
          return
        }

        setHeroPinned(true)
        setSceneProgress(0)
        const vw = window.innerWidth
        const vh = window.innerHeight
        const ar1 = isMob ? MOBILE_AR : DESKTOP_AR
        const ar2 = isMob ? MOBILE_AR : DESKTOP_AR
        const w1 = computeCoverSize(vw, vh, ar1)
        const w2 = computeCoverSize(vw, vh, ar2)
        const a = isMob ? anchorsData.mobile : anchorsData.desktop

        // Medium framing (03_in_01 / 04_in_02)
        const medFrame = frameImageRectToViewport(vw, vh, w1.w, w1.h, a.mediumRect, a.master, 'cover')

        // Portico tight framing inside World 1 (aligns pillars/canopy/steps to viewport)
        const p1Box = {
          x: a.portico.colLeftOuter - (a.portico.colRightOuter - a.portico.colLeftOuter) * 0.48,
          y: a.portico.canopyTop - (a.portico.stepsBottom - a.portico.canopyTop) * 0.16,
          w: (a.portico.colRightOuter - a.portico.colLeftOuter) * 1.96,
          h: (a.portico.stepsBottom - a.portico.canopyTop) * 1.38,
        }
        const portico1Frame = frameImageRectToViewport(
          vw,
          vh,
          w1.w,
          w1.h,
          p1Box,
          a.master,
          isMob ? 'contain-pad' : 'cover',
          isMob ? 0.96 : 1,
        )

        const clampFrame = (f: { scale: number; x: number; y: number }, wW: number, wH: number) => {
          const scale = Math.max(1, f.scale)
          const maxX = Math.max(0, (scale * wW - vw) / 2)
          const maxY = Math.max(0, (scale * wH - vh) / 2)
          return {
            scale,
            x: Math.max(-maxX, Math.min(maxX, f.x)),
            y: Math.max(-maxY, Math.min(maxY, f.y)),
          }
        }

        // Matched World 2 initial framing (using same pillar/canopy/steps box in portico master!)
        const p2Box = {
          x:
            a.porticoCloseup.colLeftOuter -
            (a.porticoCloseup.colRightOuter - a.porticoCloseup.colLeftOuter) * 0.48,
          y:
            a.porticoCloseup.canopyTop -
            (a.porticoCloseup.stepsBottom - a.porticoCloseup.canopyTop) * 0.16,
          w: (a.porticoCloseup.colRightOuter - a.porticoCloseup.colLeftOuter) * 1.96,
          h: (a.porticoCloseup.stepsBottom - a.porticoCloseup.canopyTop) * 1.38,
        }
        const portico2Match = clampFrame(
          frameImageRectToViewport(
            vw,
            vh,
            w2.w,
            w2.h,
            p2Box,
            a.porticoMaster,
            isMob ? 'contain-pad' : 'cover',
            isMob ? 0.96 : 1,
          ),
          w2.w,
          w2.h,
        )

        // Settled World 2 hold: ensure ALL 4 pillars & steps fit edge-to-edge with ZERO seams!
        // On mobile (9:16), master 06 already frames all 4 pillars + stairs + NNRG sign at scale 1.
        // On desktop (16:9), cover scale 1.03 of Closeup 05c frames all 4 pillars + full stairs cleanly.
        const portico2Hold = isMob
          ? { scale: 1, x: 0, y: 0 }
          : (() => {
              const p2HoldBox = {
                x:
                  a.porticoCloseup.colLeftOuter -
                  (a.porticoCloseup.colRightOuter - a.porticoCloseup.colLeftOuter) * 0.44,
                y:
                  a.porticoCloseup.canopyTop -
                  (a.porticoCloseup.stepsBottom - a.porticoCloseup.canopyTop) * 0.12,
                w: (a.porticoCloseup.colRightOuter - a.porticoCloseup.colLeftOuter) * 1.88,
                h: (a.porticoCloseup.stepsBottom - a.porticoCloseup.canopyTop) * 1.32,
              }
              const f = frameImageRectToViewport(vw, vh, w2.w, w2.h, p2HoldBox, a.porticoMaster, 'cover')
              return clampFrame(f, w2.w, w2.h)
            })()

        // Final approach into the black metal gate
        const gateZoomRaw = frameImageRectToViewport(
          vw,
          vh,
          w2.w,
          w2.h,
          a.porticoCloseup.gate,
          a.porticoMaster,
          'cover',
        )
        gateZoomRaw.scale = Math.min(gateZoomRaw.scale * 1.15, 3.6)
        const gx = ((a.porticoCloseup.gate.x + a.porticoCloseup.gate.w / 2) / a.porticoMaster.w) * w2.w
        const gy = ((a.porticoCloseup.gate.y + a.porticoCloseup.gate.h / 2) / a.porticoMaster.h) * w2.h
        gateZoomRaw.x = -(gx - w2.w / 2) * gateZoomRaw.scale
        gateZoomRaw.y = -(gy - w2.h / 2) * gateZoomRaw.scale
        const gateZoom = clampFrame(gateZoomRaw, w2.w, w2.h)

        const scrollDistance = Math.round(vh * (isMob ? 4.2 : 5.0))
        const hiddenDelta = titleHiddenDeltaRef.current
        const focalShiftPct = parseFloat(world1.style.getPropertyValue('--focal-shift')) || 0

        // Ensure section height reserves exact scroll track for CSS sticky stage (zero pin-spacer DOM mutations!)
        section.style.height = `${scrollDistance + vh}px`

        // Initial assembled-start states (explicitly preserve -50% centering!)
        gsap.set(world1, {
          xPercent: -50,
          yPercent: -50 + focalShiftPct,
          scale: 1,
          x: 0,
          y: 0,
          force3D: true,
        })
        gsap.set(world2, {
          opacity: 0,
          xPercent: -50,
          yPercent: -50,
          scale: portico2Match.scale,
          x: portico2Match.x,
          y: portico2Match.y,
          width: w2.w,
          height: w2.h,
          force3D: true,
        })
        gsap.set(fg, { scale: 1.035, yPercent: 1.1, force3D: true })
        gsap.set(titleMove, { y: hiddenDelta, opacity: 0, force3D: true })
        if (overlay) gsap.set(overlay, { autoAlpha: 1, display: 'flex' })
        if (gateLeft) gsap.set(gateLeft, { rotateY: 0, opacity: 1, transformOrigin: 'left center' })
        if (gateRight) gsap.set(gateRight, { rotateY: 0, opacity: 1, transformOrigin: 'right center' })
        if (gateVoid) gsap.set(gateVoid, { opacity: 0 })
        if (thresholdVeil) gsap.set(thresholdVeil, { opacity: 0 })

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          onUpdate: () => {
            setSceneProgress(tl.progress())
          },
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.28,
            invalidateOnRefresh: true,
          },
        })

        // Segment 1: 0.00 -> assembleEnd (0.18) Assembly
        const riseDur = SCENE_BANDS.riseEnd - SCENE_BANDS.assembleEnd
        const holdDur = SCENE_BANDS.holdEnd - SCENE_BANDS.riseEnd
        const medDur = SCENE_BANDS.mediumEnd - SCENE_BANDS.holdEnd
        const portDur = SCENE_BANDS.porticoEnd - SCENE_BANDS.mediumEnd

        tl.to(fg, { scale: 1, yPercent: 0, duration: SCENE_BANDS.assembleEnd, ease: 'power2.out' }, 0)

        // Segment 2: assembleEnd -> riseEnd Title slow rise behind real roof
        tl.to(titleMove, { opacity: 1, duration: 0.01 }, SCENE_BANDS.assembleEnd - 0.01)
        tl.to(titleMove, { y: 0, duration: riseDur, ease: 'power2.out' }, SCENE_BANDS.assembleEnd)

        // Segment 3: riseEnd -> holdEnd Hold window (completely still; hover-only ink glint arms here)
        tl.to({}, { duration: holdDur }, SCENE_BANDS.riseEnd)

        // Segment 4: holdEnd -> mediumEnd Move to medium framing centring gate
        if (overlay) {
          tl.to(overlay, { autoAlpha: 0, duration: 0.07, ease: 'power1.out' }, SCENE_BANDS.holdEnd)
          tl.set(overlay, { display: 'none' }, SCENE_BANDS.holdEnd + 0.071)
        }
        tl.to(
          world1,
          {
            xPercent: -50,
            yPercent: -50,
            scale: medFrame.scale,
            x: medFrame.x,
            y: medFrame.y,
            duration: medDur,
            ease: 'power2.inOut',
          },
          SCENE_BANDS.holdEnd,
        ).to(
          titleMove,
          { y: hiddenDelta * 1.18, duration: medDur * 0.45, ease: 'power2.in' },
          SCENE_BANDS.holdEnd,
        )

        // Segment 5: mediumEnd -> porticoEnd Approach portico + matched dissolve into portico closeup
        tl.to(
          world1,
          {
            xPercent: -50,
            yPercent: -50,
            scale: portico1Frame.scale,
            x: portico1Frame.x,
            y: portico1Frame.y,
            duration: portDur * 0.68,
            ease: 'power2.inOut',
          },
          SCENE_BANDS.mediumEnd,
        )
          .to(world2, { opacity: 1, duration: 0.07, ease: 'power1.inOut' }, SCENE_BANDS.mediumEnd + 0.07)
          .to(
            world2,
            {
              xPercent: -50,
              yPercent: -50,
              scale: portico2Hold.scale,
              x: portico2Hold.x,
              y: portico2Hold.y,
              duration: 0.08,
              ease: 'power2.out',
            },
            SCENE_BANDS.mediumEnd + 0.11,
          )

        // Segment 6: porticoEnd -> 1.00 Zoom toward gate, swing open both leaves, expand threshold
        tl.to(
          world2,
          {
            xPercent: -50,
            yPercent: -50,
            scale: gateZoom.scale,
            x: gateZoom.x,
            y: gateZoom.y,
            duration: 1 - SCENE_BANDS.porticoEnd - 0.02,
            ease: 'power2.in',
          },
          SCENE_BANDS.porticoEnd,
        )
        if (gateVoid) {
          tl.to(gateVoid, { opacity: 1, duration: 0.03 }, SCENE_BANDS.gateOpenStart - 0.005)
        }
        if (gateLeft) {
          tl.to(
            gateLeft,
            { rotateY: -84, duration: 0.07, ease: 'power2.inOut' },
            SCENE_BANDS.gateOpenStart,
          )
        }
        if (gateRight) {
          tl.to(
            gateRight,
            { rotateY: 84, duration: 0.07, ease: 'power2.inOut' },
            SCENE_BANDS.gateOpenStart,
          )
        }
        if (thresholdVeil) {
          tl.to(
            thresholdVeil,
            { opacity: 1, duration: 1 - SCENE_BANDS.thresholdExpandStart, ease: 'power2.out' },
            SCENE_BANDS.thresholdExpandStart,
          )
        }

        return () => {
          setHeroPinned(false)
          section.style.height = ''
        }
      },
    )

    cameraReady.current = true
    return () => {
      cameraReady.current = false
      mm.revert()
    }
  }, [motionOn, runtime, tlReadyTick, sceneError, sceneKey])

  // Light PerfGuard during scroll only
  useEffect(() => {
    if (!motionOn) return
    let lastT = 0
    let slowCount = 0
    let totalCount = 0
    let badWindows = 0
    let rafId = 0
    let idleTimer: ReturnType<typeof setTimeout> | null = null

    const tick = (t: number) => {
      if (lastT) {
        const dt = t - lastT
        totalCount++
        if (dt > 34) slowCount++
        if (totalCount >= 90) {
          if (slowCount / totalCount > 0.25) {
            badWindows++
            if (badWindows >= 2 && fx === 'full') {
              setFxDegraded(true)
              return
            }
            if (badWindows >= 2) {
              pauseForPerformance()
              return
            }
          } else {
            badWindows = 0
          }
          totalCount = 0
          slowCount = 0
        }
      }
      lastT = t
      rafId = requestAnimationFrame(tick)
    }

    const onScroll = () => {
      if (window.scrollY > window.innerHeight * 6) return
      if (!rafId) rafId = requestAnimationFrame(tick)
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        if (rafId) cancelAnimationFrame(rafId)
        rafId = 0
        lastT = 0
      }, 240)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) cancelAnimationFrame(rafId)
      if (idleTimer) clearTimeout(idleTimer)
    }
  }, [motionOn, sceneKey, fx])

  const entranceReady = motionOn && world2Ready && !sceneError
  const gate = isMobile ? MOBILE_GATE : DESKTOP_GATE
  const lines = isMobile && narrowMobile ? ['NNRG', 'TECH FEST', '2027'] : ['NNRG', 'TECH FEST 2027']

  return (
    <>
      <section
        id="home"
        ref={sectionRef}
        aria-label="NNRG Tech Fest 2027 campus introduction"
        style={motionOn && !sceneError && sectionHeightPx ? { height: `${sectionHeightPx}px` } : undefined}
        className={cn(
          'relative w-full overflow-x-clip bg-[#b0d7f9]',
          motionOn && !sceneError ? 'nnrg-hero-track' : 'hero-static',
        )}
      >
        <div ref={stageRef} className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#b0d7f9]">
          {/* The wide campus photograph and the title share one camera. */}
          <div ref={world1Ref} className="hero-world z-10">
            <div ref={fgRef} className="pointer-events-none absolute inset-0 z-10">
              {showBackup ? (
                <img
                  alt="Nalla Narasimha Reddy Group of Institutions integrated campus building"
                  src={isMobile ? '/media/campus-m-1242.webp' : '/media/og-campus.jpg'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <picture className="block h-full w-full">
                  <source
                    media="(max-aspect-ratio: 4/5)"
                    srcSet="/media/campus-m-828.avif 828w, /media/campus-m-1242.avif 1242w, /media/campus-m-2160.avif 2160w"
                    sizes="100vw"
                    type="image/avif"
                  />
                  <source
                    media="(max-aspect-ratio: 4/5)"
                    srcSet="/media/campus-m-828.webp 828w, /media/campus-m-1242.webp 1242w, /media/campus-m-2160.webp 2160w"
                    sizes="100vw"
                    type="image/webp"
                  />
                  <source
                    srcSet="/media/campus-d-1280.avif 1280w, /media/campus-d-1672.avif 1672w"
                    sizes="100vw"
                    type="image/avif"
                  />
                  <img
                    data-campus-photo=""
                    src="/media/campus-d-1672.webp"
                    srcSet="/media/campus-d-1280.webp 1280w, /media/campus-d-1672.webp 1672w"
                    sizes="100vw"
                    alt="Nalla Narasimha Reddy Group of Institutions integrated campus building"
                    width={1672}
                    height={941}
                    decoding="async"
                    fetchPriority="high"
                    onError={() => {
                      setShowBackup(true)
                      setSceneError('The full campus photograph could not load.')
                    }}
                    className="h-full w-full object-cover"
                  />
                </picture>
              )}
            </div>

            {/* The sky aperture hides only the typography. No RGB cutout seams on zoom. */}
            <div className="hero-sky-aperture pointer-events-none absolute inset-0 z-20">
              <div ref={titleWrapRef} className="hero-type-position absolute inset-x-0 flex justify-center">
                <div
                  ref={titleMoveRef}
                  className="nnrg-title-move relative inline-flex flex-col items-center"
                >
                  <h1
                    ref={titleElRef}
                    aria-label="NNRG TECH FEST 2027"
                    style={{ fontSize: 'var(--hero-title-size)' }}
                    className="m-0 flex flex-col items-center text-center leading-none"
                  >
                    {lines.map((line, idx) => (
                      <span key={line} data-title-line className="nnrg-title-line relative">
                        {line === 'TECH FEST 2027' ? (
                          <>TECH FEST <span className="nnrg-inline-year">2027</span></>
                        ) : line}
                        <i aria-hidden className="inline-block w-0" />
                        {idx < lines.length - 1 ? ' ' : ''}
                      </span>
                    ))}
                  </h1>

                  {/* Pointer-only luminous glow, twinkling stars & shooting star canvas (strictly clipped inside letters, occluded by roof!) */}
                  <canvas
                    ref={glowCanvasRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* WORLD 2: Portico closeup + opening black metal gate leaves (always mounted so GSAP binds refs reliably) */}
          <div
            ref={world2Ref}
            aria-hidden="true"
            className="hero-world pointer-events-none z-20 opacity-0"
            style={{ visibility: porticoLoaded ? 'visible' : 'hidden' }}
          >
            <picture className="block h-full w-full">
              {entranceReady && (
                <>
                  <source
                    media="(max-aspect-ratio: 4/5)"
                    srcSet="/media/portico-m-1080.avif 1080w, /media/portico-m-1620.avif 1620w"
                    sizes="100vw"
                    type="image/avif"
                  />
                  <source
                    media="(max-aspect-ratio: 4/5)"
                    srcSet="/media/portico-m-1080.webp 1080w, /media/portico-m-1620.webp 1620w"
                    sizes="100vw"
                    type="image/webp"
                  />
                  <source
                    srcSet="/media/portico-d-1920.avif 1920w, /media/portico-d-2880.avif 2880w"
                    sizes="100vw"
                    type="image/avif"
                  />
                </>
              )}
              <img
                src={entranceReady ? '/media/portico-d-1920.webp' : undefined}
                key={sceneKey}
                onLoad={() => setPorticoLoaded(true)}
                onError={() => setSceneError('The campus entrance could not load.')}
                alt=""
                className="h-full w-full object-cover"
                fetchPriority="low"
                decoding="async"
              />
            </picture>

            {/* Shaded architectural gallery threshold behind the gate leaves */}
            <div
              ref={gateVoidRef}
              className="absolute opacity-0"
              style={{
                left: `${gate.norm.x * 100}%`,
                top: `${gate.norm.y * 100}%`,
                width: `${gate.norm.w * 100}%`,
                height: `${gate.norm.h * 100}%`,
                background: 'var(--gate-void-bg)',
              }}
            />

            {/* Hinged gate leaves (exact crops from portico master) */}
            <div
              className="absolute"
              style={{
                left: `${gate.norm.x * 100}%`,
                top: `${gate.norm.y * 100}%`,
                width: `${gate.norm.w * 100}%`,
                height: `${gate.norm.h * 100}%`,
                perspective: '900px',
                transformStyle: 'preserve-3d',
              }}
            >
              <picture className="block">
                {entranceReady && (
                  <source
                    media="(max-aspect-ratio: 4/5)"
                    srcSet="/media/gate-m-left.webp"
                    type="image/webp"
                  />
                )}
                <img
                  ref={gateLeftRef}
                  src={entranceReady ? '/media/gate-d-left.webp' : undefined}
                  alt=""
                  fetchPriority="low"
                  decoding="async"
                  className="absolute top-0 left-0 h-full object-cover"
                  style={{
                    width: '50%',
                    transformOrigin: 'left center',
                    backfaceVisibility: 'hidden',
                  }}
                />
              </picture>
              <picture className="block">
                {entranceReady && (
                  <source
                    media="(max-aspect-ratio: 4/5)"
                    srcSet="/media/gate-m-right.webp"
                    type="image/webp"
                  />
                )}
                <img
                  ref={gateRightRef}
                  src={entranceReady ? '/media/gate-d-right.webp' : undefined}
                  alt=""
                  fetchPriority="low"
                  decoding="async"
                  className="absolute top-0 right-0 h-full object-cover"
                  style={{
                    width: '50%',
                    transformOrigin: 'right center',
                    backfaceVisibility: 'hidden',
                  }}
                />
              </picture>
            </div>
          </div>

          {/* Seamless threshold veil bridging open gate into warm porcelain Departments */}
          <div
            ref={thresholdVeilRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 opacity-0"
            style={{
              background: 'var(--threshold-veil-bg)',
            }}
          />

          <div className="campus-intro" aria-hidden="true">
            <div className="campus-intro-mark">
              <svg viewBox="0 0 220 78" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 76h216M8 76V42h45V30h30V16h54v14h30v12h45v34M53 76V43h114v33M83 30h54M65 52v24m12-24v24m66-24v24m12-24v24M93 76V55h34v21M21 53h19m-19 9h19m140-9h19m-19 9h19" />
              </svg>
              <strong>NNRG</strong>
              <span>TECH FEST 2027</span>
            </div>
          </div>
          <HeroOverlay overlayRef={overlayRef} onExplore={explore} />

          {/* Skip intro link (visible on focus for keyboard/hurried visitors) */}
          <a
            href="#departments"
            onClick={(e) => {
              e.preventDefault()
              document.getElementById('departments')?.scrollIntoView({ behavior: 'auto' })
            }}
            className="skip-link"
          >
            Skip intro to events
          </a>
        </div>
      </section>

      {sceneError && (
        <div
          role="status"
          className="mx-auto mt-4 flex max-w-[1280px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5DDDF] bg-[#F7E9EC] px-4 py-3 text-sm text-[#450D20]"
        >
          <span>{sceneError}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowBackup(false)
                setPorticoLoaded(false)
                setSceneError(null)
                setSceneKey((k) => k + 1)
              }}
              className="lite-btn lite-btn-sm lite-btn-clear"
            >
              Retry effects
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.setItem('nnrg.motion.v1', 'off')
                } catch {
                  // ignore
                }
                window.location.reload()
              }}
              className="lite-btn lite-btn-sm lite-btn-tinted"
            >
              Turn motion off and retry
            </button>
          </div>
        </div>
      )}
    </>
  )
}
