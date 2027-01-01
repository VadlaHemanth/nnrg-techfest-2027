import { flushSync } from 'react-dom'
import { prepareTitleGlow } from '@/scene/titleGlow'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'
import { setFxDegraded } from './fx'
import { nextFrame, waitForGlass } from './glassReady'

async function prepare() {
  const critical = Array.from(
    document.querySelectorAll<HTMLImageElement>(
      '#campus-loader img, header img, #home [data-hero-base] img',
    ),
  )
  const results = await Promise.allSettled([
    ...critical.map(image => image.decode()),
    // Also load the currency glyph used by the first row of event cards.
    document.fonts.load('600 16px "Inter Variable"', 'Events₹'),
    document.fonts.load('400 48px "Archivo Black"', 'NNRG'),
  ])
  await document.fonts.ready
  return results.every(result => result.status === 'fulfilled')
}

export function startCurtain() {
  const root = document.documentElement
  if (!root.hasAttribute('data-campus-loading')) return
  const controller = new AbortController()
  const signal = controller.signal
  const skip = document.getElementById('campus-continue') as HTMLButtonElement | null
  let timer: number | undefined

  function finish() {
    if (signal.aborted) return
    const restoreFocus = document.activeElement?.closest('#campus-loader')
    window.clearTimeout(timer)
    controller.abort()
    window.dispatchEvent(new Event('campus:ready'))
    if (restoreFocus) document.querySelector<HTMLElement>('header .site-logo')?.focus({ preventScroll: true })
  }

  function fallback() {
    if (signal.aborted) return
    // The hard deadline can fire between a WebGL commit and its first
    // drawing. Release only after the fallback controls are back in the DOM.
    flushSync(() => setFxDegraded(true))
    finish()
  }

  window.addEventListener('campus:timeout', fallback, { signal })
  window.addEventListener('pagehide', finish, { signal })

  async function boot() {
    // A prerendered h1 can exist before React has hydrated the controls.
    while (!signal.aborted && (!document.querySelector('main h1') ||
      document.querySelector('.event-deck:not([data-deck-ready])'))) await nextFrame()
    if (signal.aborted) return
    await nextFrame()
    const assets = await prepare()
    if (signal.aborted) return
    // A tap ends the play period, never the preparation. The five seconds
    // include downloads and drawing, even on a slow first visit.
    const prepared = waitForGlass(signal)
    let play: Promise<void> | undefined
    if (assets && skip && root.dataset.campusIntro && getMotionEnabled()) {
      try {
        localStorage.setItem('nnrg.welcome.v1', 'seen')
      } catch { /* The current visit still works without storage. */ }
      const started = performance.getEntriesByName('campus-welcome')[0]?.startTime ?? performance.now()
      const remaining = Math.ceil(started + 5000 - performance.now())
      if (!location.hash && !location.search) {
        play = new Promise(resolve => {
          const advance = () => resolve()
          signal.addEventListener('abort', advance)
          skip.disabled = false
          skip.addEventListener('click', () => {
            skip.setAttribute('aria-busy', 'true')
            skip.textContent = 'Preparing…'
            advance()
          }, { signal, once: true })
          window.addEventListener('keydown', event => {
            if (event.key === 'Escape') advance()
          }, { signal })
          window.addEventListener('hashchange', advance, { signal })
          const unsubscribe = subscribeMotion(() => { if (!getMotionEnabled()) advance() })
          signal.addEventListener('abort', unsubscribe)
          if (remaining > 0) timer = window.setTimeout(advance, remaining)
          else advance()
        })
      }
    }
    await Promise.all([prepared, play])
    if (signal.aborted) return
    await prepareTitleGlow()
    // Resize, storage and OS preference changes can replace surfaces while
    // the visitor is still playing with the stars.
    if (play) await waitForGlass(signal)
    finish()
  }
  void boot().catch(fallback)
}
