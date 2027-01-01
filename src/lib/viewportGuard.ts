// Fixed chrome is placed against the layout viewport. While mobile browser bars move, the layout
// and visual viewports can briefly disagree, which leaves the header partly above the visible
// area. Measure that disagreement and follow it. At rest, or while the reader has pinch zoomed,
// the variable is 0 and nothing moves.
export function guardVisualViewport() {
  const viewport = window.visualViewport
  if (!viewport || !matchMedia('(pointer: coarse)').matches) return
  const root = document.documentElement
  let frame = 0
  let last = 0
  const update = () => {
    frame = 0
    const zoomed = Math.abs(viewport.scale - 1) > 0.02
    const next = zoomed ? 0 : Math.max(0, Math.round(viewport.offsetTop * 2) / 2)
    if (next === last) return
    last = next
    root.style.setProperty('--vv-top', next + 'px')
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }
  viewport.addEventListener('resize', schedule, { passive: true })
  viewport.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('orientationchange', schedule, { passive: true })
  update()
}
