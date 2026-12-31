import type { SweepFrom } from '@/components/liquid-glass/glass-sweep'
import { getFxMode } from '@/lib/fx'
import { getMotionEnabled } from '@/state/motion'

type SweepModule = typeof import('@/components/liquid-glass/glass-sweep')

let cachedSweep: SweepModule | null = null
let sweepPromise: Promise<SweepModule> | null = null

export function loadGlassSweep(): Promise<SweepModule> {
  if (cachedSweep) return Promise.resolve(cachedSweep)
  sweepPromise ??= import('@/components/liquid-glass/glass-sweep').then((mod) => {
    cachedSweep = mod
    return mod
  })
  return sweepPromise
}

function reducedMotion(): boolean {
  if (typeof window === 'undefined') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function sweepAllowed(): boolean {
  if (typeof window === 'undefined') return false
  if (getFxMode() !== 'full' || !getMotionEnabled()) return false
  if (reducedMotion()) return false
  return typeof document.startViewTransition === 'function'
}

function liteThemeSweepAllowed(): boolean {
  if (typeof window === 'undefined') return false
  if (!getMotionEnabled() || reducedMotion()) return false
  return true
}

/**
 * Force every mounted Liquid Glass host to re-sample surface color & backdrop snapshot
 * immediately (e.g., on dark<->light theme switch), eliminating stale header pills.
 */
export function refreshAllGlass(): void {
  if (typeof document === 'undefined') return
  const pulse = () => {
    window.dispatchEvent(new Event('nnrg-theme-changed'))
  }
  requestAnimationFrame(pulse)
  window.setTimeout(pulse, 220)
}

/** Idle-warm the sweep WebGL shaders once full glass + motion are active. */
export function warmPageSweep(anchor?: Element | null, from: SweepFrom = 'top'): () => void {
  if (!sweepAllowed()) return () => {}
  let stop = () => {}
  let cancelled = false
  void loadGlassSweep().then(
    (mod) => {
      if (cancelled || !sweepAllowed()) return
      stop = mod.warmSweep(anchor ?? undefined, from)
    },
    () => {},
  )
  return () => {
    cancelled = true
    stop()
  }
}

/**
 * Lightweight viewport-wide top-to-bottom theme sweep for Motion On without WebGL2 Liquid Glass.
 * Uses GPU-composited View Transition clip-path when available plus a subtle luminous glass ribbon.
 */
function runLiteTopThemeSweep(applyTheme: () => void): void {
  const root = document.documentElement
  const spawnRibbon = () => {
    const ribbon = document.createElement('div')
    ribbon.className = 'nnrg-theme-sweep-ribbon'
    ribbon.setAttribute('aria-hidden', 'true')
    ribbon.setAttribute('data-glass-skip', '')
    document.body.appendChild(ribbon)
    window.setTimeout(() => ribbon.remove(), 620)
  }

  if (typeof document.startViewTransition === 'function') {
    root.dataset.themeSweep = 'top'
    spawnRibbon()
    try {
      const vt = document.startViewTransition(() => {
        applyTheme()
        refreshAllGlass()
      })
      void vt.finished.finally(() => {
        delete root.dataset.themeSweep
      })
      return
    } catch {
      delete root.dataset.themeSweep
    }
  }

  spawnRibbon()
  applyTheme()
  refreshAllGlass()
}

/**
 * Run viewport-wide top-to-bottom Liquid Glass sweep for theme toggling in BOTH directions
 * (never button-origin / radial). Uses genuine Liquid Glass when supported, lightweight top-down
 * fallback when Motion On (lite), and instant swap when Motion Off or reduced motion.
 */
export function runThemeSweep(_originEl: Element | null | undefined, applyTheme: () => void): void {
  if (!sweepAllowed()) {
    if (liteThemeSweepAllowed()) {
      runLiteTopThemeSweep(applyTheme)
    } else {
      applyTheme()
      refreshAllGlass()
    }
    return
  }
  const run = (mod: SweepModule) => {
    const started = mod.sweepPage({
      at: { x: window.innerWidth / 2, y: 0 },
      from: 'top',
      under: null,
      tune: {
        gather: 60,
        snap: 100,
        run: 640,
        release: 360,
        letGo: 180,
        hold: 0.22,
        strike: 0.36,
        peek: 0.04,
      },
      work: Promise.resolve(),
      change: () => {
        applyTheme()
        refreshAllGlass()
      },
    })
    if (!started) {
      runLiteTopThemeSweep(applyTheme)
    } else {
      window.setTimeout(refreshAllGlass, 760)
    }
  }
  if (cachedSweep) {
    run(cachedSweep)
  } else {
    void loadGlassSweep().then(run, () => {
      runLiteTopThemeSweep(applyTheme)
    })
  }
}

/**
 * Run a radial Liquid Glass sweep from an Event Register button into the Redirecting screen.
 */
export function runRadialSweep(originEl: Element | null | undefined, onSwap: () => void): void {
  if (!sweepAllowed()) {
    onSwap()
    return
  }
  const run = (mod: SweepModule) => {
    const origin =
      originEl && originEl.isConnected
        ? mod.sweepFrom(originEl, 'center')
        : { at: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, from: 'center' as SweepFrom }
    const started = mod.sweepPage({
      ...origin,
      from: 'center',
      under: null,
      tune: {
        gather: 90,
        snap: 130,
        run: 600,
        release: 360,
        letGo: 200,
        hold: 0.36,
        strike: 0.58,
        peek: 0.04,
      },
      work: Promise.resolve(),
      change: onSwap,
    })
    if (!started) onSwap()
  }
  if (cachedSweep) {
    run(cachedSweep)
  } else {
    void loadGlassSweep().then(run, onSwap)
  }
}
