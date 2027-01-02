import { flushSync } from 'react-dom'
import { prepareTitleGlow } from '@/scene/titleGlow'
import { setFxDegraded } from './fx'
import { getMotionEnabled } from '@/state/motion'
import { holdView } from './glassPaint'
import { nextFrame, waitForGlass } from './glassReady'
import { loadGlassSweep, OPEN_TURN, openingWarm, sweepAllowed } from './glassSweep'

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

// How long the post-slide "Opening" stays readable at the least where no
// sweep gathers the page first.
const OPENING_MS = 480
// The slider finishes shrinking into "Opening" this long before a sweep strikes at the earliest.
const OPENING_SWEEP_MS = 1100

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

  // Load, draw and warm the page behind the curtain from the start, while
  // the visitor reaches for the slider, so opening usually waits on nothing.
  let assets = false
  const prepared = (async () => {
    // A prerendered h1 can exist before React has hydrated the controls.
    while (!signal.aborted && (!document.querySelector('main h1') ||
      document.querySelector('.event-deck:not([data-deck-ready])'))) await nextFrame()
    if (signal.aborted) return
    await nextFrame()
    assets = await prepare()
    if (signal.aborted) return
    await waitForGlass(signal)
    if (signal.aborted) return
    await prepareTitleGlow()
    // Everything is drawn and warm behind the curtain.
    root.dataset.campusPrepared = ''
  })()

  // What Opening waits for once the visitor has slid: the page above, its
  // glass again (resizes, storage and preference changes can replace
  // surfaces while the gate waits) and the opening sweep's own warm-up.
  async function ready() {
    await prepared
    if (signal.aborted) return
    if (assets && root.dataset.campusIntro) {
      try {
        localStorage.setItem('nnrg.welcome.v1', 'seen')
      } catch { /* The current visit still works without storage. */ }
    }
    await waitForGlass(signal)
    await openingWarm()
  }

  // The visitor opens the site from the gate (see CampusGate). Nothing else
  // does: no timer, key or hash change skips it.
  window.addEventListener('campus:opening', event => {
    const control = (event as CustomEvent<{ control?: Element }>).detail?.control ?? null
    void open(control).catch(fallback)
  }, { signal, once: true })

  async function open(control: Element | null) {
    const openedAt = performance.now()
    // Finish drawing the page first, while Opening shows. The sweep's lean
    // copies the page every frame, and while a copy is pending no other
    // glass surface can be drawn: started early, it would starve the page's
    // own warm-up until the stall deadline.
    const resume = control && !root.hasAttribute('data-campus-prepared') ? holdView(control) : null
    await prepared
    resume?.()
    if (signal.aborted) return
    const work = ready()
    // The Liquid Glass way: the page leans in around the slider while Opening
    // waits, then a ring from the thumb wipes the curtain away to the hero.
    if (control?.isConnected && sweepAllowed()) {
      const mod = await loadGlassSweep().catch(() => null)
      if (signal.aborted) return
      // Opening reads as a crisp spinner before the ring strikes, and the sweep still waits
      // for whatever is left of the page, its glass and its own warm-up.
      const floor = new Promise<void>(resolve => {
        window.setTimeout(resolve, Math.max(0, openedAt + OPENING_SWEEP_MS - performance.now()))
      })
      const played = mod?.sweepPage({
        ...mod.sweepFrom(control, 'center'),
        // No box of the curtain's colours floats over the campus while the ring travels.
        keep: undefined,
        under: null,
        colors: null,
        tune: OPEN_TURN,
        work: Promise.all([work, floor]).then(() => undefined),
        // Inside the view transition: the curtain is gone at once in the new page.
        change: () => {
          root.dataset.campusSwept = ''
          finish()
        },
      })
      if (played) return
    }
    await work
    // Opening stays painted and readable for a moment however warm the page is.
    await nextFrame()
    await nextFrame()
    const rest = openedAt + OPENING_MS - performance.now()
    if (rest > 0) await new Promise(resolve => setTimeout(resolve, rest))
    if (signal.aborted) return
    if (!getMotionEnabled()) return finish()
    // No sweep (no WebGL2 or view transitions): the curtain opens as a ring
    // from where it was slid.
    const loader = document.getElementById('campus-loader')
    const box = (control ?? document.querySelector('.campus-gate'))?.getBoundingClientRect()
    if (loader && box) {
      loader.style.setProperty('--campus-x', `${box.left + box.width / 2}px`)
      loader.style.setProperty('--campus-y', `${box.top + box.height / 2}px`)
      root.dataset.campusRadial = ''
      const done = () => delete root.dataset.campusRadial
      loader.addEventListener('animationend', done, { once: true })
      window.setTimeout(done, 1600)
    }
    finish()
  }

  void prepared.catch(fallback)
}
