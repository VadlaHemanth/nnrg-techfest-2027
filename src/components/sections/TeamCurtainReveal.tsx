import { useEffect, useState, type CSSProperties, type RefObject } from 'react'
import { ChevronDown } from 'lucide-react'
import { useHydrated } from '@/lib/glassReady'

export type TeamRevealPhase = 'idle' | 'armed' | 'playing' | 'done'

const REVEAL_TOTAL_MS = 3800
const LOADER_SETTLE_MS = 240
const VISIBLE_FRACTION = 0.42
const IO_THRESHOLD_STEPS = 40

// Once per page load: a remount after playback (or mid-playback) goes straight to the final state.
let teamRevealPlayed = false

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function syncFocalY(section: HTMLElement) {
  const rect = section.getBoundingClientRect()
  if (rect.height <= 0) return
  const header = document.querySelector('header')
  const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || rect.height
  const visibleTop = Math.max(rect.top, headerBottom)
  const visibleBottom = Math.min(rect.bottom, viewportHeight)
  let focal: number
  if (visibleBottom - visibleTop > 40) {
    focal = (visibleTop + visibleBottom) / 2 - rect.top
  } else {
    focal = Math.min(Math.max(rect.height * 0.42, 180), Math.max(180, rect.height - 120))
  }
  const clamped = Math.min(Math.max(focal, 120), Math.max(120, rect.height - 96))
  section.style.setProperty('--team-focal-y', `${Math.round(clamped)}px`)
}

function visibleEnough(section: HTMLElement): boolean {
  const rect = section.getBoundingClientRect()
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight
  if (rect.height <= 0 || viewportHeight <= 0) return false
  const visibleTop = Math.max(rect.top, 0)
  const visibleBottom = Math.min(rect.bottom, viewportHeight)
  const visible = Math.max(0, visibleBottom - visibleTop)
  const required = VISIBLE_FRACTION * Math.min(rect.height, viewportHeight)
  return required > 0 && visible >= required
}

type RevealRun = 'idle' | 'playing' | 'done'

export function useTeamCurtainReveal(
  sectionRef: RefObject<HTMLElement | null>,
  motionOn: boolean,
): TeamRevealPhase {
  const hydrated = useHydrated()
  const [run, setRun] = useState<RevealRun>('idle')
  const motionAllowed = hydrated && motionOn && !prefersReducedMotion()

  // SSR keeps the plain section; hydration arms the stage before paint via the store update.
  let phase: TeamRevealPhase
  if (!hydrated) {
    phase = 'idle'
  } else if (run === 'done') {
    phase = 'done'
  } else if (run === 'playing') {
    phase = motionOn ? 'playing' : 'done'
  } else if (!motionAllowed || teamRevealPlayed) {
    phase = 'done'
  } else {
    phase = 'armed'
  }

  // Motion turned off before the reveal finished: settle permanently on the final state.
  useEffect(() => {
    if (motionOn || run === 'done') return
    const id = window.setTimeout(() => setRun('done'), 0)
    return () => window.clearTimeout(id)
  }, [motionOn, run])

  // Wait until the section fills enough of the viewport, then play once.
  useEffect(() => {
    if (phase !== 'armed') return
    const section = sectionRef.current
    if (!section) return
    if (typeof IntersectionObserver === 'undefined') {
      const fallback = window.setTimeout(() => setRun('done'), 0)
      return () => window.clearTimeout(fallback)
    }
    const root = document.documentElement
    let started = false
    let waitingForLoader = false
    let settleTimer = 0
    let resizeRaf = 0
    let loaderObserver: MutationObserver | null = null

    const start = () => {
      if (started) return
      started = true
      syncFocalY(section)
      teamRevealPlayed = true
      setRun('playing')
    }

    const loaderActive = () => root.hasAttribute('data-campus-loading')

    const watchLoader = () => {
      if (waitingForLoader) return
      waitingForLoader = true
      loaderObserver = new MutationObserver(() => {
        if (loaderActive()) return
        loaderObserver?.disconnect()
        loaderObserver = null
        waitingForLoader = false
        settleTimer = window.setTimeout(() => {
          if (started || loaderActive()) return
          if (visibleEnough(section)) start()
        }, LOADER_SETTLE_MS)
      })
      loaderObserver.observe(root, { attributes: true, attributeFilter: ['data-campus-loading'] })
    }

    const attempt = () => {
      if (started || !visibleEnough(section)) return
      if (loaderActive()) {
        watchLoader()
        return
      }
      start()
    }

    const thresholds = Array.from(
      { length: IO_THRESHOLD_STEPS + 1 },
      (_, i) => i / IO_THRESHOLD_STEPS,
    )
    const io = new IntersectionObserver(attempt, { threshold: thresholds })
    io.observe(section)
    let initRaf = requestAnimationFrame(() => {
      initRaf = 0
      attempt()
    })

    const onResize = () => {
      if (resizeRaf) return
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0
        attempt()
      })
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      io.disconnect()
      loaderObserver?.disconnect()
      window.clearTimeout(settleTimer)
      cancelAnimationFrame(initRaf)
      cancelAnimationFrame(resizeRaf)
      window.removeEventListener('resize', onResize)
    }
  }, [phase, sectionRef])

  // Keep the focal point on the visible slice while the timeline runs, then release overlays.
  useEffect(() => {
    if (phase !== 'playing') return
    const section = sectionRef.current
    if (!section) return
    let raf = 0
    const schedule = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        syncFocalY(section)
      })
    }
    window.addEventListener('resize', schedule, { passive: true })
    window.addEventListener('scroll', schedule, { passive: true })
    const timer = window.setTimeout(() => {
      setRun('done')
    }, REVEAL_TOTAL_MS)
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule)
    }
  }, [phase, sectionRef])

  return phase
}

type DustMote = {
  x: number
  y: number
  size: number
  opacity: number
  dx: number
  dy: number
  duration: number
  delay: number
}

type MoteStyle = CSSProperties & Record<`--${string}`, string>

function makeDust(seed: number, count: number): DustMote[] {
  let state = seed >>> 0
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
  return Array.from({ length: count }, () => {
    const size = 2 + Math.round(next() * 4)
    const x = Math.round((4 + next() * 92) * 10) / 10
    const y = Math.round((5 + next() * 90) * 10) / 10
    const opacity = Math.round((0.35 + next() * 0.5) * 100) / 100
    const dx = Math.round((next() * 34 - 17) * 10) / 10
    const dy = Math.round((-8 - next() * 26) * 10) / 10
    const duration = Math.round((5.5 + next() * 5.5) * 100) / 100
    const delay = -Math.round(next() * 10 * 100) / 100
    return { x, y, size, opacity, dx, dy, duration, delay }
  })
}

const STAGE_DUST = makeDust(0x51a7e, 16)
const ATMOS_DUST = makeDust(0xa70f, 18)

function moteStyle(mote: DustMote): MoteStyle {
  return {
    left: `${mote.x}%`,
    top: `${mote.y}%`,
    width: `${mote.size}px`,
    height: `${mote.size}px`,
    '--nnrg-o': `${mote.opacity}`,
    '--nnrg-dx': `${mote.dx}px`,
    '--nnrg-dy': `${mote.dy}px`,
    '--nnrg-d': `${mote.duration}s`,
    '--nnrg-delay': `${mote.delay}s`,
  }
}

export function TeamCurtainStage() {
  return (
    <div className="nnrg-team-stage" aria-hidden="true" data-team-stage="">
      <div className="nnrg-team-veil" />
      <div className="nnrg-team-stage-dust">
        {STAGE_DUST.map((mote, i) => (
          <span key={i} className="nnrg-team-mote" style={moteStyle(mote)} />
        ))}
      </div>
      <div className="nnrg-team-curtain nnrg-team-curtain--left" />
      <div className="nnrg-team-curtain nnrg-team-curtain--right" />
      <div className="nnrg-team-seam" />
      <div className="nnrg-team-flash">
        <span className="nnrg-team-flash-ring" />
        <span className="nnrg-team-flash-h" />
        <span className="nnrg-team-flash-v" />
        <span className="nnrg-team-flash-ghost nnrg-team-flash-ghost--a" />
        <span className="nnrg-team-flash-ghost nnrg-team-flash-ghost--b" />
        <span className="nnrg-team-flash-core" />
      </div>
    </div>
  )
}

export function TeamAtmosphere() {
  return (
    <div className="nnrg-team-atmosphere" aria-hidden="true" data-team-atmos="">
      <div className="nnrg-team-atmos-glow nnrg-team-atmos-glow--a" />
      <div className="nnrg-team-atmos-glow nnrg-team-atmos-glow--b" />
      <div className="nnrg-team-atmos-sweep" />
      <div className="nnrg-team-atmos-dust">
        {ATMOS_DUST.map((mote, i) => (
          <span key={i} className="nnrg-team-mote" style={moteStyle(mote)} />
        ))}
      </div>
    </div>
  )
}

export function TeamScrollCue() {
  return (
    <div className="nnrg-team-cue" aria-hidden="true">
      <span className="nnrg-team-cue-ring">
        <ChevronDown className="nnrg-team-cue-chevron" strokeWidth={2.2} />
      </span>
    </div>
  )
}
