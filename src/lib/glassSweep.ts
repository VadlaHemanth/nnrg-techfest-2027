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

function sweepAllowed(): boolean {
  return typeof document !== 'undefined' && typeof document.startViewTransition === 'function' &&
    getFxMode() === 'full' && getMotionEnabled()
}

// setTheme calls this once per change. Only mounted WebGL hosts need to
// re-sample the updated DOM. CSS surfaces inherit the new palette directly.
export function refreshAllGlass(): void {
  if (getFxMode() !== 'full') return
  requestAnimationFrame(() => window.dispatchEvent(new Event('nnrg-theme-changed')))
}

// Fetch code only. The band, lean and their contexts are created on first use.
export function warmThemeSweep(): void {
  if (!sweepAllowed() || cachedSweep) return
  void loadGlassSweep().catch(() => {})
}

let cancelBand: (() => void) | undefined

function runLiteTopThemeSweep(nextTheme: ThemeTarget, applyTheme: () => void): void {
  if (!getMotionEnabled() || document.hidden) {
    applyTheme()
    return
  }
  const root = document.documentElement
  const band = document.createElement('div')
  band.className = `nnrg-theme-sweep-band nnrg-theme-sweep-band--${nextTheme}`
  band.setAttribute('aria-hidden', 'true')
  band.setAttribute('data-glass-skip', '')
  let transition: ViewTransition | undefined
  let changed = false
  const finish = () => {
    if (cancelBand !== finish) return
    cancelBand = undefined
    transition?.skipTransition()
    band.remove()
    delete root.dataset.themeSweep
  }
  cancelBand = finish

  const change = () => {
    if (changed || cancelBand !== finish) return
    changed = true
    applyTheme()
    document.body.appendChild(band)
  }
  const playStandalone = () => {
    if (cancelBand !== finish) return
    delete root.dataset.themeSweep
    change()
    band.addEventListener('animationend', finish, { once: true })
    band.addEventListener('animationcancel', finish, { once: true })
    // On a busy phone the first paint can be later than the entire sweep.
    // Never time out a pending animation. Handle user styles that disable it.
    requestAnimationFrame(() => {
      if (cancelBand === finish && !band.getAnimations().length) finish()
    })
  }

  if (typeof document.startViewTransition !== 'function') {
    playStandalone()
    return
  }

  // A named layer in the new snapshot starts *with* the clip, even if the
  // browser takes a while to capture the page. A rejected capture still gets
  // the same animated band, with no second theme change.
  root.dataset.themeSweep = 'top'
  try {
    transition = document.startViewTransition(change)
    const turn = transition
    void turn.ready.then(() => turn.finished.then(finish, finish), playStandalone)
  } catch {
    playStandalone()
  }
}

export function runThemeSweep(
  originEl: Element | null | undefined,
  nextTheme: ThemeTarget,
  applyTheme: () => void,
): void {
  cancelBand?.()
  const lite = () => runLiteTopThemeSweep(nextTheme, applyTheme)
  if (!sweepAllowed()) return lite()

  const run = (mod: SweepModule) => {
    if (!sweepAllowed()) return lite()
    const control = originEl && originEl.isConnected ? originEl : null
    const origin = control
      ? mod.sweepFrom(control, 'center')
      : { at: { x: window.innerWidth - 44, y: 34 }, keep: undefined, above: 0 }
    try {
      if (mod.sweepPage({
        at: origin.at,
        keep: origin.keep,
        above: origin.above,
        from: 'top',
        colors: null,
        tune: { ...THEME_TURN, palette: THEME_PALETTE[nextTheme] },
        work: Promise.resolve(),
        change: applyTheme,
      })) return
    } catch {
      // The band uses a separate context which can fail even on a working engine.
    }
    lite()
  }

  if (cachedSweep) return run(cachedSweep)
  // A cold chunk on a slow connection must not hold the theme button hostage.
  let pending = true
  const timeout = window.setTimeout(() => {
    pending = false
    lite()
  }, 180)
  void loadGlassSweep().then(
    (mod) => {
      window.clearTimeout(timeout)
      if (pending) run(mod)
    },
    () => {
      window.clearTimeout(timeout)
      if (pending) lite()
    },
  )
}
