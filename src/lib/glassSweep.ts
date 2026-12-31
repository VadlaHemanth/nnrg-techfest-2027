import type { SweepFrom } from '@/components/liquid-glass/glass-sweep'
import { getFxMode } from '@/lib/fx'
import { getMotionEnabled } from '@/state/motion'

type SweepModule = typeof import('@/components/liquid-glass/glass-sweep')
export type ThemeTarget = 'dark' | 'light'

let cachedSweep: SweepModule | null = null
let sweepPromise: Promise<SweepModule> | null = null

/**
 * Reference theme-switch configuration adapted from bilalgursen/liquid-glass (MIT,
 * src/site/theme.ts) & glimm's theme toggle demo (MIT): subtle gather lean toward the
 * pressed control, followed by a full-width top-to-bottom band reveal (`look: 'band'`,
 * `from: 'top'`, `colors: null`) with directional cosine palettes.
 */
export const THEME_TURN = {
  look: 'band' as const,
  gather: 620,
  hold: 1,
  strike: 1,
  snap: 440,
  release: 220,
  run: 2700,
  tight: 28,
  curve: 0.12,
  alpha: 1.1,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.09,
}

export const THEME_PALETTE = {
  dark: {
    a: [0.6845, 0.4668, 0.5485] as [number, number, number],
    b: [0.3523, 0.3275, 0.4449] as [number, number, number],
    c: [0.5, 0.5, 0.5] as [number, number, number],
    d: [0.8777, 0.2144, 0.525] as [number, number, number],
  },
  light: {
    a: [0.2145, 0.5587, 0.8347] as [number, number, number],
    b: [0.258, 0.2285, 0.173] as [number, number, number],
    c: [0.5, 0.5, 0.5] as [number, number, number],
    d: [0.3511, 0.9302, 0.6401] as [number, number, number],
  },
}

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
 * cleanly when dark<->light flips, eliminating stale header pills.
 */
export function refreshAllGlass(): void {
  if (typeof document === 'undefined') return
  const pulse = () => {
    window.dispatchEvent(new Event('nnrg-theme-changed'))
  }
  requestAnimationFrame(pulse)
  window.setTimeout(pulse, 220)
}

/**
 * Lightweight idle/intent module prefetch for the reference band theme switch.
 * Avoids costly upfront WebGL wave snapshot compilation while keeping first toggle responsive.
 */
export function warmThemeSweep(): void {
  if (!sweepAllowed() || cachedSweep) return
  void loadGlassSweep().catch(() => {})
}

/**
 * Lightweight full-width top-to-bottom band reveal for Motion On devices without WebGL2 glass.
 * Uses GPU-composited View Transition clip-path plus a soft palette-matched band gliding top-to-bottom.
 */
function runLiteTopThemeSweep(nextTheme: ThemeTarget, applyTheme: () => void): void {
  const root = document.documentElement
  const spawnBand = () => {
    const band = document.createElement('div')
    band.className = `nnrg-theme-sweep-band nnrg-theme-sweep-band--${nextTheme}`
    band.setAttribute('aria-hidden', 'true')
    band.setAttribute('data-glass-skip', '')
    document.body.appendChild(band)
    window.setTimeout(() => band.remove(), 700)
  }

  if (typeof document.startViewTransition === 'function') {
    root.dataset.themeSweep = 'top'
    spawnBand()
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

  spawnBand()
  applyTheme()
  refreshAllGlass()
}

/**
 * Reference header theme switch:
 * - Supported Liquid Glass (fx=full + Motion On): faithful `sweepPage` band turn (`TURN`,
 *   `PALETTE[nextTheme]`, subtle lean toward the pressed control via `sweepFrom(control, 'center')`,
 *   full-width top-down band `from: 'top'`, `colors: null`).
 * - Lite Motion On fallback: lightweight GPU View-Transition top-down band reveal both ways.
 * - Motion Off / prefers-reduced-motion: instantaneous theme swap.
 */
export function runThemeSweep(
  originEl: Element | null | undefined,
  nextTheme: ThemeTarget,
  applyTheme: () => void,
): void {
  if (!sweepAllowed()) {
    if (liteThemeSweepAllowed()) {
      runLiteTopThemeSweep(nextTheme, applyTheme)
    } else {
      applyTheme()
      refreshAllGlass()
    }
    return
  }

  const run = (mod: SweepModule) => {
    const control = originEl && originEl.isConnected ? originEl : null
    const origin = control
      ? mod.sweepFrom(control, 'center')
      : { at: { x: window.innerWidth - 44, y: 34 }, keep: undefined, above: 0 }
    const played = mod.sweepPage({
      at: origin.at,
      keep: origin.keep,
      above: origin.above,
      from: 'top',
      colors: null,
      tune: { ...THEME_TURN, palette: THEME_PALETTE[nextTheme] },
      work: Promise.resolve(),
      change: () => {
        applyTheme()
        refreshAllGlass()
      },
    })
    if (!played) {
      runLiteTopThemeSweep(nextTheme, applyTheme)
    } else {
      window.setTimeout(refreshAllGlass, 900)
      window.setTimeout(refreshAllGlass, THEME_TURN.gather + THEME_TURN.run + 120)
    }
  }

  if (cachedSweep) {
    run(cachedSweep)
  } else {
    void loadGlassSweep().then(run, () => {
      runLiteTopThemeSweep(nextTheme, applyTheme)
    })
  }
}

/**
 * Run a radial Liquid Glass sweep from an Event Register button into the Redirecting screen.
 * Kept strictly separate from theme toggling.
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
