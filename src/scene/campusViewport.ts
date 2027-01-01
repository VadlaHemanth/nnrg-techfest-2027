// Toolbar and keyboard animations can resize the visual viewport many times.
// Keep a single composition for each touch viewport width. The controls use
// the unobscured height, and the photo covers the fully retracted toolbar.
export function anchorCampus(home: HTMLElement, stage: HTMLElement) {
  const controls = home.querySelector<HTMLElement>('.campus-controls')
  // Some WebKit ports expose a coarse primary pointer with zero reported
  // touch points. They still resize their visual viewport on touch scroll.
  if (!controls || (!navigator.maxTouchPoints && !matchMedia('(pointer: coarse)').matches)) return

  const viewport = window.visualViewport
  let width = 0
  let height = 0
  let safe = 0
  function measure() {
    if (viewport && viewport.scale !== 1) return
    const nextWidth = document.documentElement.clientWidth
    const visible = Math.round(viewport?.height ?? innerHeight)
    if (!visible || !nextWidth) return
    const sameWidth = width === nextWidth
    if (sameWidth && document.activeElement?.matches('input, textarea, [contenteditable]')) return
    if (sameWidth && Math.abs(visible - height) <= 128) {
      // Older browsers may open with the toolbar hidden. Once seen, reserve
      // its space without moving the photo or changing the scroll distance.
      if (visible < safe) {
        safe = visible
        home.style.setProperty('--campus-safe', safe + 'px')
      }
      return
    }

    width = nextWidth
    height = visible
    home.style.removeProperty('--campus-height')
    home.style.removeProperty('--campus-safe')
    safe = Math.min(controls!.clientHeight, visible)
    const large = stage.clientHeight
    // Some WebViews report the current height for all viewport units. Leave
    // ground below the controls for the next toolbar collapse in that case.
    const bleed = large <= safe ? Math.min(96, Math.round(safe * 0.14)) : 0
    home.style.setProperty('--campus-height', (large + bleed) + 'px')
    home.style.setProperty('--campus-safe', safe + 'px')
  }

  measure()
  window.addEventListener('resize', measure)
  viewport?.addEventListener('resize', measure)
  return () => {
    window.removeEventListener('resize', measure)
    viewport?.removeEventListener('resize', measure)
    home.style.removeProperty('--campus-height')
    home.style.removeProperty('--campus-safe')
  }
}
