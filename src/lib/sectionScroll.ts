import { getMotionEnabled } from '@/state/motion'

// Smooth, interruptible scroll to a section (or to the top). The destination is measured on
// every frame, so sections that lay out late (a longer event list, deferred blocks) move the
// goal instead of leaving the page short of it. Any gesture of the visitor ends the glide.

let current: AbortController | null = null

export function cancelSectionScroll() {
  current?.abort()
  current = null
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

type Target = string | number | HTMLElement

function aimAt(target: Target): number | null {
  if (typeof target === 'number') return target
  const el = typeof target === 'string' ? document.getElementById(target) : target
  if (!el || !el.isConnected) return null
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  return Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - margin))
}

/**
 * Scrolls to an element id, an element, or a page offset. Motion Off and reduced motion jump at
 * once. Returns a function that stops the glide where it is.
 */
export function scrollToSection(target: Target): () => void {
  cancelSectionScroll()
  const end = aimAt(target)
  const instant = !getMotionEnabled() || matchMedia('(prefers-reduced-motion: reduce)').matches
  if (instant) {
    if (end !== null) window.scrollTo({ top: end, behavior: 'instant' })
    return () => {}
  }

  const controller = new AbortController()
  current = controller
  const { signal } = controller
  const stop = () => controller.abort()
  // The same gestures that end the hero's own glide. A click has already been delivered by now.
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate']) {
    window.addEventListener(type, stop, { capture: true, passive: true, signal })
  }
  document.addEventListener('visibilitychange', stop, { signal })

  const from = window.scrollY
  let last = end ?? from
  const distance = Math.abs(last - from)
  const duration = Math.min(1500, Math.max(650, 620 + distance * 0.2))
  let begin = 0
  let settled = 0
  let waited = 0
  let frame = 0
  // Where this glide last put the page. Any other scroll (a script, the visitor) ends it.
  let placed = from
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame)
    if (current === controller) current = null
  })

  function tick(now: number) {
    if (signal.aborted) return
    if (!begin) begin = now
    const aim = aimAt(target)
    if (aim === null) {
      // The target's route has not rendered yet. Give it about a second.
      if (++waited > 60) return stop()
      frame = requestAnimationFrame(tick)
      return
    }
    last = aim
    const t = Math.min(1, (now - begin) / duration)
    // After the glide's own travel, a scroll this glide did not make ends it. (During the travel
    // the browser may itself adjust the position as deferred layout above the target arrives.)
    if (t >= 1 && Math.abs(window.scrollY - placed) > 3) return stop()
    const y = t < 1 ? from + (aim - from) * easeInOut(t) : aim
    window.scrollTo({ top: y, behavior: 'instant' })
    placed = window.scrollY
    if (t < 1) {
      frame = requestAnimationFrame(tick)
      return
    }
    // Keep following the destination while the layout below it settles.
    settled = Math.abs(window.scrollY - aim) <= 1 ? settled + 1 : 0
    if (settled >= 24) return stop()
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return stop
}
