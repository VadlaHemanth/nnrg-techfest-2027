import { flushSync } from 'react-dom'
import { prepareTitleGlow } from '@/scene/titleGlow'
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

// How long the post-slide "Please wait" stays readable at the least.
const OPENING_MS = 480

export function startCurtain() {
  const root = document.documentElement
  if (!root.hasAttribute('data-campus-loading')) return
  const controller = new AbortController()
  const signal = controller.signal

  function finish() {
    if (signal.aborted) return
    const restoreFocus = document.activeElement?.closest('#campus-loader')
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

  // The visitor opens the site from the gate (see CampusGate). Nothing else
  // does: no timer, key or hash change skips it.
  let openedAt = 0
  const opened = new Promise<void>(resolve => {
    window.addEventListener('campus:opening', () => {
      openedAt = performance.now()
      resolve()
    }, { signal, once: true })
    signal.addEventListener('abort', () => resolve())
  })

  async function boot() {
    // A prerendered h1 can exist before React has hydrated the controls.
    while (!signal.aborted && (!document.querySelector('main h1') ||
      document.querySelector('.event-deck:not([data-deck-ready])'))) await nextFrame()
    if (signal.aborted) return
    await nextFrame()
    const assets = await prepare()
    if (signal.aborted) return
    // Load, draw and warm the page behind the curtain while the visitor
    // reaches for the slider, so opening usually has nothing left to wait for.
    await waitForGlass(signal)
    if (signal.aborted) return
    await prepareTitleGlow()
    // Everything is drawn and warm behind the curtain.
    root.dataset.campusPrepared = ''
    await opened
    if (signal.aborted) return
    if (assets && root.dataset.campusIntro) {
      try {
        localStorage.setItem('nnrg.welcome.v1', 'seen')
      } catch { /* The current visit still works without storage. */ }
    }
    // Resize, storage and OS preference changes can replace surfaces while
    // the gate waits for the visitor.
    await waitForGlass(signal)
    // After the slide the loader says "Please wait". Even when the page is
    // already warm, paint it and leave it readable for a moment.
    await nextFrame()
    await nextFrame()
    const rest = openedAt + OPENING_MS - performance.now()
    if (rest > 0) await new Promise(resolve => setTimeout(resolve, rest))
    if (signal.aborted) return
    finish()
  }
  void boot().catch(fallback)
}
