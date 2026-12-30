let cachedViewTimeline: boolean | undefined
type MotionDeckModule = typeof import('./MotionDeck')
let cachedMotionDeck: MotionDeckModule | null = null
let motionDeckPromise: Promise<MotionDeckModule> | null = null

/**
 * True when the browser supports GPU compositor CSS Scroll-Driven Animations
 * (`animation-timeline: view()`). Cached once per document lifetime.
 */
export function supportsViewTimeline(): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false
  if (cachedViewTimeline === undefined) {
    cachedViewTimeline = CSS.supports('animation-timeline: view()')
  }
  return cachedViewTimeline
}

export function getLoadedMotionDeck(): MotionDeckModule | null {
  return cachedMotionDeck
}

export function loadMotionDeck(): Promise<MotionDeckModule> {
  if (cachedMotionDeck) return Promise.resolve(cachedMotionDeck)
  motionDeckPromise ??= import('./MotionDeck').then((mod) => {
    cachedMotionDeck = mod
    return mod
  })
  return motionDeckPromise
}
