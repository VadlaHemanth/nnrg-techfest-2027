import { graphicsSettled } from './capabilities'
import { getFxMode, setFxDegraded } from './fx'
import { warmThemeSweep } from '@/lib/glassSweep'
import { preloadEventDetail } from '@/lib/preloadDetails'
import { getMotionEnabled, pauseForPerformance } from '@/state/motion'

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

async function prepare() {
  const fonts = document.fonts.ready
  const critical = Array.from(
    document.querySelectorAll<HTMLImageElement>(
      '#campus-loader img, header img, #home [data-hero-base] img',
    ),
  )
  const assets = Promise.all(
    critical.map((image) =>
      image.decode().catch(() => {
        /* Fallback gracefully if a single asset fails to decode. */
      }),
    ),
  )
  // Run critical asset decode, font readiness, and bounded GPU capability probe in parallel.
  // Never block initial reveal or refresh on WebGL shader compilation or DOM snapshots:
  // glass controls paint their matched CSS frosted surfaces immediately and upgrade cleanly.
  await Promise.all([fonts, assets, graphicsSettled(220)])
}

function scheduleIdleGlassWarm() {
  if (getFxMode() !== 'full' || !getMotionEnabled()) return
  const run = () => {
    if (getFxMode() !== 'full' || !getMotionEnabled()) return
    // Lazily fetch dialog + theme-band JS chunks during late idle without forcing
    // competing WebGL shader compilations during the initial post-refresh frame burst.
    preloadEventDetail()
    warmThemeSweep()
  }
  window.setTimeout(() => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(run, { timeout: 2500 })
    } else {
      run()
    }
  }, 1200)
}

export function startCurtain() {
  const root = document.documentElement
  if (!root.hasAttribute('data-campus-loading')) return
  const controller = new AbortController()
  const signal = controller.signal

  function finish() {
    if (signal.aborted) return
    controller.abort()
    window.dispatchEvent(new Event('campus:ready'))
    scheduleIdleGlassWarm()
  }

  function fallback(glassOnly = false) {
    if (signal.aborted) return
    setFxDegraded(true)
    if (!glassOnly) pauseForPerformance()
    finish()
  }

  window.addEventListener('campus:timeout', () => fallback(true), { signal })
  window.addEventListener('pagehide', finish, { signal })

  async function boot() {
    while (!document.querySelector('main h1') && !signal.aborted) await frame()
    if (signal.aborted) return
    await frame()
    try {
      await prepare()
    } catch {
      fallback(false)
      return
    }
    if (signal.aborted) return
    finish()
  }
  void boot()
}
