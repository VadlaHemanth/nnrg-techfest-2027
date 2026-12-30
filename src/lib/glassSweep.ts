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

function sweepAllowed(): boolean {
  if (typeof window === 'undefined') return false
  if (getFxMode() !== 'full' || !getMotionEnabled()) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return typeof document.startViewTransition === 'function'
}

/**
 * Force every mounted Liquid Glass host to re-sample surface color & backdrop snapshot
 * immediately (e.g., on dark<->light theme switch), eliminating stale header pills.
 */
export function refreshAllGlass(): void {
  if (typeof document === 'undefined') return
  const pulse = () => {
    window.dispatchEvent(new Event('nnrg-theme-changed'))
    document.querySelectorAll('[data-glass-host]').forEach((host) => {
      host.dispatchEvent(new Event('glass-measure'))
    })
  }
  pulse()
  requestAnimationFrame(pulse)
  window.setTimeout(pulse, 180)
}

/** Idle-warm the sweep WebGL shaders once full glass + motion are active. */
export function warmPageSweep(anchor?: Element | null, from: SweepFrom = 'center'): () => void {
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
 * Run official Liquid Glass sweepPage for theme toggle (instant fallback when Motion Off / lite / no WebGL).
 */
export function runThemeSweep(originEl: Element | null | undefined, applyTheme: () => void): void {
  if (!sweepAllowed()) {
    applyTheme()
    refreshAllGlass()
    return
  }
  const run = (mod: SweepModule) => {
    const origin =
      originEl && originEl.isConnected
        ? mod.sweepFrom(originEl, 'center')
        : { at: { x: window.innerWidth - 40, y: 32 }, from: 'center' as SweepFrom }
    const started = mod.sweepPage({
      ...origin,
      from: 'center',
      under: null,
      tune: {
        gather: 80,
        snap: 120,
        run: 620,
        release: 380,
        letGo: 200,
        hold: 0.28,
        strike: 0.45,
        peek: 0.04,
      },
      work: Promise.resolve(),
      change: () => {
        applyTheme()
        refreshAllGlass()
      },
    })
    if (!started) {
      applyTheme()
      refreshAllGlass()
    } else {
      window.setTimeout(refreshAllGlass, 680)
      window.setTimeout(refreshAllGlass, 950)
    }
  }
  if (cachedSweep) {
    run(cachedSweep)
  } else {
    void loadGlassSweep().then(run, () => {
      applyTheme()
      refreshAllGlass()
    })
  }
}

/**
 * Trigger an official Liquid Glass radial sweep as #campus-loader lifts on capable Motion-On devices.
 * Never blocks or hangs the reveal: falls back immediately if sweep cannot run.
 */
export function runLoaderRevealSweep(onReveal: () => void): void {
  let revealed = false
  const revealOnce = () => {
    if (revealed) return
    revealed = true
    onReveal()
  }
  if (!sweepAllowed() || !cachedSweep) {
    revealOnce()
    return
  }
  // Failsafe so the startup curtain can never stay up past 260ms even if a browser defers view transition.
  const guard = window.setTimeout(revealOnce, 260)
  const started = cachedSweep.sweepPage({
    at: { x: window.innerWidth / 2, y: window.innerHeight * 0.44 },
    from: 'center',
    under: null,
    tune: {
      gather: 0,
      snap: 0,
      hold: 0,
      strike: 0,
      beat: 0,
      run: 720,
      release: 340,
      letGo: 200,
      peek: 0.04,
      alpha: 0.85,
    },
    work: Promise.resolve(),
    change: () => {
      window.clearTimeout(guard)
      revealOnce()
    },
  })
  if (!started) {
    window.clearTimeout(guard)
    revealOnce()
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
