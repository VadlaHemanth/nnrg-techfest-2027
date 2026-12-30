import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import anchorsData from './anchors.json'
import { HeroOverlay } from './HeroOverlay'
import { useExploreEvents } from './useExploreEvents'
import {
  SCENE_BANDS,
  setHeroPinned,
  setSceneProgress,
  setTitleRevealed,
} from './sceneStore'
import { createTitleGlow, type TitleGlowController } from './titleGlow'
import { useHydrated } from '@/lib/glassReady'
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

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - edge0) / Math.max(0.0001, edge1 - edge0)))
  return t * t * (3 - 2 * t)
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
  const entranceStackRef = useRef<HTMLDivElement>(null)
  const skyLayerRef = useRef<HTMLDivElement>(null)
  const buildingLayerRef = useRef<HTMLDivElement>(null)
  const treesLayerRef = useRef<HTMLDivElement>(null)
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
  const entrancePlayedRef = useRef(false)

  const [isMobile, setIsMobile] = useState(false)
  const [narrowMobile, setNarrowMobile] = useState(false)
  const titleHiddenDeltaRef = useRef<number>(190)
  const [sceneError, setSceneError] = useState<string | null>(null)
  const [sceneKey, setSceneKey] = useState(0)
  const [tlReadyTick, setTlReadyTick] = useState(0)
  const hydrated = useHydrated()
  const [porticoLoaded, setPorticoLoaded] = useState(false)
  const [showBackup, setShowBackup] = useState(false)
  const explore = useExploreEvents(cameraReady, Boolean(sceneError))

  useEffect(() => {
    if (!motionOn || !getMotionEnabled() || sceneError || runtime) return
    let cancelled = false
    import('./cameraRuntime').then(
      (module) => {
        if (!cancelled) setRuntime(module)
      },
      () => {
        if (!cancelled) pauseForPerformance()
      },
    )
    return () => {
      cancelled = true
    }
  }, [motionOn, runtime, sceneError])

  // Measure viewport orientation and font metrics safely on client
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let mounted = true
    let width = 0
    let height = 0
    const measure = () => {
      if (!mounted) return
      const vw = stage.clientWidth
      const vh = stage.clientHeight
      width = vw
      height = vh
      const mob = vw / vh <= 0.8
      setIsMobile(mob)
      setNarrowMobile(vw < 600)

      const world = world1Ref.current
      const titleWrap = titleWrapRef.current
      const titleEl = titleElRef.current
      if (!world || !titleWrap || !titleEl) return

      const ar = mob ? MOBILE_AR : DESKTOP_AR
      const { w: worldW, h: worldH } = computeCoverSize(vw, vh, ar)
      world.style.width = `${worldW}px`
      world.style.height = `${worldH}px`
      world.style.setProperty('--ar', String(ar))

      // Subtle ultrawide vertical bias on desktop only; strictly 0 on mobile to prevent pre-scroll jump.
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
      if (ctx) {
        ctx.letterSpacing = '-1.5px'
        ctx.font = '400 100px "Archivo Black", "Arial Black", sans-serif'
        const wm = ctx.measureText(widestLine)
        if (wm.width > 50) emRatio = wm.width / 100
        const hm = ctx.measureText('H')
        const digits = ctx.measureText('2027')
        if (digits.actualBoundingBoxAscent > 20) {
          yearCap = (digits.actualBoundingBoxAscent + digits.actualBoundingBoxDescent) / 100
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
      const last = titleEl.querySelector<HTMLElement>('[data-title-line]:last-child')
      const marker = last?.lastElementChild as HTMLElement | null
      const baseline = (lines.length - 1) * fontSize * 0.84 + (marker?.offsetTop ?? capPx)
      const restTop = roofYWorld + capPx * (mob ? 0.13 : 0.14) - baseline
      titleWrap.style.setProperty('--title-top', `${restTop}px`)
      if (mob && vw < 600) {
        // Calibrated across all four glyphs against the sky mask (~19-21% tucked behind roof).
        titleEl.style.setProperty('--year-offset', `${0.32 * yearCap * fontSize}px`)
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
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      if (Math.round(w) !== width || Math.round(h) !== height) measure()
    })
    observer.observe(stage)
    return () => {
      mounted = false
      observer.disconnect()
    }
  }, [sceneKey, isMobile, narrowMobile, motionOn])

  // Living moving gradient glow + delicate pinpoint falling shooting stars inside title ink (desktop & mobile)
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!motionOn || !getMotionEnabled() || sceneError) return
    const container = titleMoveRef.current
    const canvas = glowCanvasRef.current
    const titleEl = titleElRef.current
    const worldEl = world1Ref.current
    if (!container || !canvas || !titleEl || !worldEl || tlReadyTick === 0) return

    const ctrl = createTitleGlow({
      container,
      visualCanvas: canvas,
      titleEl,
      maskUrl: isMobile ? '/media/campus-m-sky-mask.png' : '/media/campus-d-sky-mask.png',
      getWorldRect: () => worldEl.getBoundingClientRect(),
    })
    glowCtrlRef.current = ctrl

    return () => {
      ctrl.destroy()
      glowCtrlRef.current = null
    }
  }, [isMobile, narrowMobile, tlReadyTick, sceneKey, motionOn, sceneError])

  // Single continuous smooth zoom ScrollTrigger + post-loader 4-layer hero entrance
  useLayoutEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const world1 = world1Ref.current
    const world2 = world2Ref.current
    const fg = fgRef.current
    const entranceStack = entranceStackRef.current
    const skyLayer = skyLayerRef.current
    const buildingLayer = buildingLayerRef.current
    const treesLayer = treesLayerRef.current
    const titleMove = titleMoveRef.current
    const overlay = overlayRef.current
    const gateLeft = gateLeftRef.current
    const gateRight = gateRightRef.current
    const gateVoid = gateVoidRef.current
    const thresholdVeil = thresholdVeilRef.current

    if (!tlReadyTick || !section || !stage || !world1 || !world2 || !titleMove) return

    cameraReady.current = false
    if (!motionOn || !getMotionEnabled() || sceneError || !runtime) {
      setHeroPinned(false)
      setTitleRevealed(true)
      setSceneProgress(0)
      if (fg) fg.style.opacity = '1'
      if (entranceStack) entranceStack.style.visibility = 'hidden'
      section.dataset.heroEntrance = 'settled'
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
          setTitleRevealed(true)
          setSceneProgress(0)
          if (fg) gsap.set(fg, { opacity: 1, scale: 1, yPercent: 0 })
          if (entranceStack) gsap.set(entranceStack, { autoAlpha: 0 })
          gsap.set(titleMove, { y: 0, opacity: 1 })
          if (overlay) gsap.set(overlay, { autoAlpha: 1, display: 'flex' })
          section.dataset.heroEntrance = 'settled'
          return
        }

        setHeroPinned(true)
        const vw = stage.clientWidth
        const vh = stage.clientHeight
        const ar1 = isMob ? MOBILE_AR : DESKTOP_AR
        const ar2 = isMob ? MOBILE_AR : DESKTOP_AR
        const w1 = computeCoverSize(vw, vh, ar1)
        const w2 = computeCoverSize(vw, vh, ar2)
        const a = isMob ? anchorsData.mobile : anchorsData.desktop

        // Matched portico framing box across World 1 (wide master) & World 2 (high-res portico closeup)
        const widthMult = isMob ? 1.32 : 1.72
        const heightMult = isMob ? 1.28 : 1.24
        const xPad = (widthMult - 1) / 2
        const yPad = (heightMult - 1) / 2
        const p1ColW = a.portico.colRightOuter - a.portico.colLeftOuter
        const p1ColH = a.portico.stepsBottom - a.portico.canopyTop
        const p1Box = {
          x: a.portico.colLeftOuter - p1ColW * xPad,
          y: a.portico.canopyTop - p1ColH * yPad,
          w: p1ColW * widthMult,
          h: p1ColH * heightMult,
        }
        const p2ColW = a.porticoCloseup.colRightOuter - a.porticoCloseup.colLeftOuter
        const p2ColH = a.porticoCloseup.stepsBottom - a.porticoCloseup.canopyTop
        const p2Box = {
          x: a.porticoCloseup.colLeftOuter - p2ColW * xPad,
          y: a.porticoCloseup.canopyTop - p2ColH * yPad,
          w: p2ColW * widthMult,
          h: p2ColH * heightMult,
        }

        const frameMode = isMob ? 'contain-pad' : 'cover'
        const portico1Raw = frameImageRectToViewport(vw, vh, w1.w, w1.h, p1Box, a.master, frameMode, 1)
        const portico1Frame = clampToCover(vw, vh, w1.w, w1.h, portico1Raw.scale, portico1Raw.x, portico1Raw.y)

        const portico2Raw = frameImageRectToViewport(
          vw,
          vh,
          w2.w,
          w2.h,
          p2Box,
          a.porticoMaster,
          frameMode,
          1,
        )
        const portico2Match = clampToCover(vw, vh, w2.w, w2.h, Math.max(1.06, portico2Raw.scale), portico2Raw.x, portico2Raw.y)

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
        gateZoomRaw.scale = Math.min(Math.max(portico2Match.scale * 1.85, gateZoomRaw.scale * 1.15), 3.6)
        const gx = ((a.porticoCloseup.gate.x + a.porticoCloseup.gate.w / 2) / a.porticoMaster.w) * w2.w
        const gy = ((a.porticoCloseup.gate.y + a.porticoCloseup.gate.h / 2) / a.porticoMaster.h) * w2.h
        gateZoomRaw.x = -(gx - w2.w / 2) * gateZoomRaw.scale
        gateZoomRaw.y = -(gy - w2.h / 2) * gateZoomRaw.scale
        const gateZoom = clampToCover(vw, vh, w2.w, w2.h, gateZoomRaw.scale, gateZoomRaw.x, gateZoomRaw.y)

        // Continuous exponential zoom invariants: World 1 and World 2 move at identical angular velocity
        const rMatch = portico1Frame.scale / portico2Match.scale
        const sTotal = Math.max(portico1Frame.scale * 1.35, rMatch * gateZoom.scale)
        const logTotal = Math.log(sTotal)
        const uScale2One = Math.max(0.32, Math.min(0.62, Math.log(rMatch) / logTotal))
        const blendSpan = 0.11

        const scrollDistance = Math.round(vh * (isMob ? 3.4 : 4.0))
        const hiddenDelta = titleHiddenDeltaRef.current
        const focalShiftPct = isMob ? 0 : parseFloat(world1.style.getPropertyValue('--focal-shift')) || 0

        section.style.height = `${scrollDistance + vh}px`

        // Zero pre-scroll photo shift on mobile & desktop: fg is always scale 1, yPercent 0!
        gsap.set(fg, { scale: 1, yPercent: 0, force3D: true })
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
          scale: 1,
          x: 0,
          y: 0,
          width: w2.w,
          height: w2.h,
          force3D: true,
        })
        if (gateLeft) gsap.set(gateLeft, { rotateY: 0, opacity: 1, transformOrigin: 'left center' })
        if (gateRight) gsap.set(gateRight, { rotateY: 0, opacity: 1, transformOrigin: 'right center' })
        if (gateVoid) gsap.set(gateVoid, { opacity: 0 })
        if (thresholdVeil) gsap.set(thresholdVeil, { opacity: 0 })

        let cancelled = false
        let entranceRaf = 0
        let entranceTl: gsap.core.Timeline | null = null
        let entranceDone = entrancePlayedRef.current || window.scrollY > 16

        const settleEntrance = () => {
          if (entranceRaf) {
            cancelAnimationFrame(entranceRaf)
            entranceRaf = 0
          }
          if (entranceTl) {
            entranceTl.kill()
            entranceTl = null
          }
          entranceDone = true
          entrancePlayedRef.current = true
          section.dataset.heroEntrance = 'settled'
          if (fg) gsap.set(fg, { opacity: 1, scale: 1, yPercent: 0 })
          if (entranceStack) gsap.set(entranceStack, { autoAlpha: 0 })
          gsap.set(titleMove, { y: 0, opacity: 1 })
          if (overlay) gsap.set(overlay, { autoAlpha: 1, display: 'flex' })
          setTitleRevealed(true)
          requestAnimationFrame(() => glowCtrlRef.current?.rebuildGeometry())
        }

        const applyZoomProgress = (p: number) => {
          if (!entranceDone && p > 0.004) {
            settleEntrance()
          }

          // 1. Single unbroken optical dolly from p=0.00 -> 0.92 (zero pauses, zero upward jump)
          const u = Math.min(1, p / 0.92)
          const S = Math.pow(sTotal, u)

          // World 1 scales smoothly from 1 -> portico1Frame.scale and beyond during handoff
          const pan1 = Math.min(1.15, (S - 1) / Math.max(0.001, portico1Frame.scale - 1))
          const w1Clamped = clampToCover(
            vw,
            vh,
            w1.w,
            w1.h,
            S,
            portico1Frame.x * pan1,
            portico1Frame.y * pan1,
          )
          const focalDecay = focalShiftPct * Math.max(0, 1 - Math.min(1, pan1))
          gsap.set(world1, {
            xPercent: -50,
            yPercent: -50 + focalDecay,
            scale: w1Clamped.scale,
            x: w1Clamped.x,
            y: w1Clamped.y,
            force3D: true,
          })

          // World 2 (high-detail portico closeup) takes over seamlessly at identical optical velocity
          const s2 = S / rMatch
          const w2Opacity = smoothstep(uScale2One, uScale2One + blendSpan, u)
          if (w2Opacity > 0.001) {
            const pan2 = Math.max(
              0,
              Math.min(1, (s2 - portico2Match.scale) / Math.max(0.001, gateZoom.scale - portico2Match.scale)),
            )
            const x2Target =
              s2 <= portico2Match.scale
                ? (portico2Match.x / portico2Match.scale) * s2
                : portico2Match.x + (gateZoom.x - portico2Match.x) * pan2
            const y2Target =
              s2 <= portico2Match.scale
                ? (portico2Match.y / portico2Match.scale) * s2
                : portico2Match.y + (gateZoom.y - portico2Match.y) * pan2
            const w2Clamped = clampToCover(vw, vh, w2.w, w2.h, s2, x2Target, y2Target)
            gsap.set(world2, {
              opacity: w2Opacity,
              xPercent: -50,
              yPercent: -50,
              scale: w2Clamped.scale,
              x: w2Clamped.x,
              y: w2Clamped.y,
              force3D: true,
            })
          } else {
            gsap.set(world2, { opacity: 0 })
          }

          // 2. Title & overlay exit cleanly as camera advances from the very first scroll
          if (entranceDone) {
            const titleOut = smoothstep(0.01, SCENE_BANDS.titleExitEnd, p)
            gsap.set(titleMove, {
              y: hiddenDelta * 0.92 * titleOut,
              opacity: 1 - smoothstep(0.11, SCENE_BANDS.titleExitEnd, p),
              force3D: true,
            })
            if (overlay) {
              const ovAlpha = 1 - smoothstep(0.36, 0.48, p)
              gsap.set(overlay, {
                autoAlpha: ovAlpha,
                display: ovAlpha <= 0.01 ? 'none' : 'flex',
              })
            }
          }

          // 3. Portico gate void + hinged gate leaves swing open + luminous/dark veil into Events
          if (gateVoid) {
            gsap.set(gateVoid, { opacity: smoothstep(0.76, 0.79, p) })
          }
          const gateSwing = smoothstep(SCENE_BANDS.gateOpenStart, SCENE_BANDS.gateOpenEnd, p)
          if (gateLeft) gsap.set(gateLeft, { rotateY: -84 * gateSwing })
          if (gateRight) gsap.set(gateRight, { rotateY: 84 * gateSwing })
          if (thresholdVeil) {
            gsap.set(thresholdVeil, { opacity: smoothstep(SCENE_BANDS.thresholdExpandStart, 1, p) })
          }
        }

        // Post-loader 4-layer entrance at scrollY = 0:
        // (1) Sky settles -> (2) Grass/trees foreground glides -> (3) NNRG building rises -> (4) Title rises behind roof
        const runLayeredEntrance = () => {
          if (cancelled || entranceDone) return
          if (window.scrollY > 16 || !entranceStack || !skyLayer || !buildingLayer || !treesLayer) {
            settleEntrance()
            applyZoomProgress(st.progress)
            return
          }
          section.dataset.heroEntrance = 'playing'
          setTitleRevealed(false)
          gsap.set(fg, { opacity: 0, scale: 1, yPercent: 0 })
          gsap.set(entranceStack, { autoAlpha: 1 })
          gsap.set(skyLayer, { opacity: 0.35, scale: 1.03, force3D: true })
          gsap.set(treesLayer, { opacity: 0, yPercent: 4.5, scale: 1.045, force3D: true })
          gsap.set(buildingLayer, { opacity: 0, yPercent: 6.5, force3D: true })
          gsap.set(titleMove, { y: hiddenDelta, opacity: 0, force3D: true })
          if (overlay) gsap.set(overlay, { autoAlpha: 1, display: 'flex' })

          entranceTl = gsap.timeline({
            onComplete: () => {
              if (cancelled) return
              entranceTl = null
              entranceDone = true
              entrancePlayedRef.current = true
              section.dataset.heroEntrance = 'settled'
              setTitleRevealed(true)
              applyZoomProgress(st.progress)
              requestAnimationFrame(() => glowCtrlRef.current?.rebuildGeometry())
            },
          })

          // (1) Sky layer fades & settles in
          entranceTl.to(skyLayer, { opacity: 1, scale: 1, duration: 0.34, ease: 'power2.out' }, 0)
          // (2) Grass/trees/road foreground glides smoothly into place
          entranceTl.to(
            treesLayer,
            { opacity: 1, yPercent: 0, scale: 1, duration: 0.48, ease: 'power2.out' },
            0.1,
          )
          // (3) NNRG building rises smoothly from below behind the foreground trees
          entranceTl.to(
            buildingLayer,
            { opacity: 1, yPercent: 0, duration: 0.56, ease: 'power3.out' },
            0.22,
          )
          // (4) NNRG TECH FEST 2027 rises smoothly behind the settled roof to exact calibrated height
          entranceTl.to(titleMove, { opacity: 1, duration: 0.08, ease: 'none' }, 0.62)
          entranceTl.to(titleMove, { y: 0, duration: 0.62, ease: 'power3.out' }, 0.62)
          // Hand off seamlessly to unified photo underneath so scroll-zoom has zero cutout edges
          entranceTl.to(fg, { opacity: 1, duration: 0.14, ease: 'none' }, 0.78)
          entranceTl.set(entranceStack, { autoAlpha: 0 }, 0.94)
        }

        const st = ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: () => '+=' + scrollDistance,
          scrub: isMob ? 0.12 : 0.22,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            setSceneProgress(self.progress)
            applyZoomProgress(self.progress)
          },
        })

        // Initial state sync
        let onLoaderReady: (() => void) | null = null
        if (entranceDone) {
          settleEntrance()
          setSceneProgress(st.progress)
          applyZoomProgress(st.progress)
        } else if (document.documentElement.hasAttribute('data-campus-loading')) {
          section.dataset.heroEntrance = 'waiting'
          setTitleRevealed(false)
          if (fg) gsap.set(fg, { opacity: 0 })
          if (entranceStack) gsap.set(entranceStack, { autoAlpha: 1 })
          if (skyLayer) gsap.set(skyLayer, { opacity: 0.35, scale: 1.03 })
          if (treesLayer) gsap.set(treesLayer, { opacity: 0, yPercent: 4.5, scale: 1.045 })
          if (buildingLayer) gsap.set(buildingLayer, { opacity: 0, yPercent: 6.5 })
          gsap.set(titleMove, { y: hiddenDelta, opacity: 0 })
          if (overlay) gsap.set(overlay, { autoAlpha: 1, display: 'flex' })
          onLoaderReady = () => {
            if (!cancelled) entranceRaf = requestAnimationFrame(runLayeredEntrance)
          }
          window.addEventListener('campus:ready', onLoaderReady, { once: true })
        } else {
          entranceRaf = requestAnimationFrame(runLayeredEntrance)
        }

        return () => {
          cancelled = true
          if (entranceRaf) cancelAnimationFrame(entranceRaf)
          if (onLoaderReady) window.removeEventListener('campus:ready', onLoaderReady)
          if (entranceTl) entranceTl.kill()
          st.kill()
          setHeroPinned(false)
          section.style.height = ''
        }
      },
    )

    cameraReady.current = true
    section.dataset.cameraReady = ''
    return () => {
      delete section.dataset.cameraReady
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
      if (window.scrollY > window.innerHeight * 5) return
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

  const entranceReady = hydrated && motionOn && !sceneError
  const gate = isMobile ? MOBILE_GATE : DESKTOP_GATE
  const lines = isMobile && narrowMobile ? ['NNRG', 'TECH FEST', '2027'] : ['NNRG', 'TECH FEST 2027']

  return (
    <>
      <section
        id="home"
        ref={sectionRef}
        aria-label="NNRG Tech Fest 2027 campus introduction"
        className={cn(
          'relative w-full overflow-x-clip bg-[#b0d7f9]',
          motionOn && !sceneError ? 'nnrg-hero-track' : 'hero-static',
        )}
      >
        <div ref={stageRef} className="campus-stage sticky top-0 w-full overflow-hidden">
          {/* The wide campus photograph and the title share one camera. */}
          <div ref={world1Ref} className="hero-world pointer-events-none z-10">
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

            {/* Post-loader separated hero entrance layers (Motion-On only; pre-decoded by startup curtain) */}
            {entranceReady && (
              <div
                ref={entranceStackRef}
                data-entrance=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-15"
              >
                <div ref={skyLayerRef} data-entrance-layer="sky" className="absolute inset-0 z-10">
                  <picture className="block h-full w-full">
                    <source media="(max-aspect-ratio: 4/5)" srcSet="/media/sky-m-720.avif" type="image/avif" />
                    <source media="(max-aspect-ratio: 4/5)" srcSet="/media/sky-m-720.webp" type="image/webp" />
                    <source srcSet="/media/sky-d-960.avif" type="image/avif" />
                    <img src="/media/sky-d-960.webp" alt="" decoding="async" className="h-full w-full object-cover" />
                  </picture>
                </div>
                <div ref={buildingLayerRef} data-entrance-layer="building" className="absolute inset-0 z-20">
                  <picture className="block h-full w-full">
                    <source
                      media="(max-aspect-ratio: 4/5)"
                      srcSet="/media/campus-m-fg-828.avif 828w, /media/campus-m-fg-1242.avif 1242w, /media/campus-m-fg-2160.avif 2160w"
                      sizes="100vw"
                      type="image/avif"
                    />
                    <source
                      media="(max-aspect-ratio: 4/5)"
                      srcSet="/media/campus-m-fg-828.webp 828w, /media/campus-m-fg-1242.webp 1242w, /media/campus-m-fg-2160.webp 2160w"
                      sizes="100vw"
                      type="image/webp"
                    />
                    <source
                      srcSet="/media/campus-d-fg-1280.avif 1280w, /media/campus-d-fg-1672.avif 1672w"
                      sizes="100vw"
                      type="image/avif"
                    />
                    <img
                      src="/media/campus-d-fg-1672.webp"
                      srcSet="/media/campus-d-fg-1280.webp 1280w, /media/campus-d-fg-1672.webp 1672w"
                      sizes="100vw"
                      alt=""
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </picture>
                </div>
                <div ref={treesLayerRef} data-entrance-layer="trees" className="absolute inset-0 z-30">
                  <picture className="block h-full w-full">
                    <source media="(max-aspect-ratio: 4/5)" srcSet="/media/trees-m-1080.avif" type="image/avif" />
                    <source media="(max-aspect-ratio: 4/5)" srcSet="/media/trees-m-1080.webp" type="image/webp" />
                    <source srcSet="/media/trees-d-1280.avif" type="image/avif" />
                    <img src="/media/trees-d-1280.webp" alt="" decoding="async" className="h-full w-full object-cover" />
                  </picture>
                </div>
              </div>
            )}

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
                          <>
                            TECH FEST <span className="nnrg-inline-year">2027</span>
                          </>
                        ) : (
                          line
                        )}
                        <i aria-hidden className="inline-block w-0" />
                        {idx < lines.length - 1 ? ' ' : ''}
                      </span>
                    ))}
                  </h1>

                  {/* Living moving gradient glow & delicate pinpoint falling stars (strictly clipped inside letters, occluded by roof) */}
                  <canvas
                    ref={glowCanvasRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* WORLD 2: High-res portico closeup + opening black metal gate leaves */}
          <div
            data-entrance=""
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
                  <source
                    srcSet="/media/portico-d-1920.webp 1920w, /media/portico-d-2880.webp 2880w"
                    sizes="100vw"
                    type="image/webp"
                  />
                </>
              )}
              <img
                src={entranceReady ? '/media/portico-d-1920.webp' : undefined}
                key={sceneKey}
                onLoad={() => setPorticoLoaded(true)}
                onError={() => pauseForPerformance()}
                alt=""
                className="h-full w-full object-cover"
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
                  onError={() => pauseForPerformance()}
                  alt=""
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
                  onError={() => pauseForPerformance()}
                  alt=""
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

          {/* Seamless threshold veil bridging open gate into warm porcelain/dark Departments */}
          <div
            ref={thresholdVeilRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 opacity-0"
            style={{
              background: 'var(--threshold-veil-bg)',
            }}
          />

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
