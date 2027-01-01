import type { GlassEngine, GlassView } from '@/components/liquid-glass/engine'

// The kit's IntersectionObserver normally waits until a host is within 120px.
// Keep the public view for each canvas so we can ask the shared engine for a
// single real frame in place, without moving the page or cloning any content.
const views = new WeakMap<HTMLCanvasElement, GlassView>()
let renderer: GlassEngine | undefined

export function prepareRenderer(engine: GlassEngine) {
  if (renderer === engine) return
  renderer = engine
  const controls = new Set<GlassView>()
  const scrollEnd = 'onscrollend' in document
  const add = engine.add
  const remove = engine.remove
  engine.add = view => {
    views.set(view.canvas, view)
    if (view.parts && view.canvas.closest('header, main')) {
      if (!controls.size) {
        document.addEventListener('scroll', onScroll, { passive: true })
        document.addEventListener('scrollend', refresh)
      }
      controls.add(view)
    }
    add(view)
  }
  engine.remove = view => {
    views.delete(view.canvas)
    if (controls.delete(view) && !controls.size) {
      document.removeEventListener('scroll', onScroll)
      document.removeEventListener('scrollend', refresh)
      window.clearTimeout(rest)
    }
    remove(view)
  }

  // The kit requests a new backdrop in capture phase. Keep the last frame
  // during travel, without suppressing input, measurements or size changes.
  // No DOM reads, texture uploads or React state changes in the scroll path.
  let rest = 0
  function onScroll() {
    for (const view of controls) {
      if (view.visible && !view.dirty && !view.held) view.repaint = false
    }
    if (!scrollEnd) {
      window.clearTimeout(rest)
      rest = window.setTimeout(refresh, 140)
    }
  }
  function refresh() {
    for (const view of controls) {
      if (view.visible) view.repaint = true
    }
    engine.wake()
  }

  // Batch compatible programs before the first component commit. Clear
  // tracks, moving lenses and tinted buttons do not all use the same shader.
  engine.prepare([])
  engine.prepare(['face', 'lit', 'tab', 'pass'])
  if (document.querySelector('#departments')) engine.prepare(['frame', 'bend', 'pass'])
}

// Only run while the curtain or switch feedback is up. Draw at most one
// additional offscreen surface per frame. The kit sets data-glass-ready in
// its drawn callback, after successful submission, never on module load.
export function paintNextGlass(): boolean {
  const engine = renderer
  if (!engine) return false
  const hosts = document.querySelectorAll<HTMLElement>('[data-glass-host]')
  let complete = !!hosts.length
  for (const host of hosts) {
    if (host.hasAttribute('data-glass-ready') || !host.offsetWidth || !host.offsetHeight) continue
    complete = false
    const canvas = host.querySelector<HTMLCanvasElement>(':scope > canvas')
    const view = canvas && views.get(canvas)
    if (!view || view.visible) continue
    view.visible = true
    view.dirty = true
    engine.wake()
    // The engine runs first. Preserve an actual intersection if the visitor
    // scrolled during a non-modal switch. A pending shader gets another frame.
    requestAnimationFrame(() => {
      const box = host.getBoundingClientRect()
      view.visible = box.bottom >= -120 && box.top <= innerHeight + 120
    })
    break
  }
  return complete
}
