import { useSyncExternalStore } from 'react'
import { prepareRenderer } from '@/lib/glassPaint'
import { checkGraphics, constrainedDevice } from '@/lib/capabilities'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

type GlassPreference = 'on' | 'off'
export interface GlassStatus {
  enabled: boolean
  mode: 'webgl' | 'css' | 'opaque' | 'off'
  preference: GlassPreference | null
}

const STORAGE_KEY = 'nnrg.glass.v1'
const initial: GlassStatus = { enabled: true, mode: 'css', preference: null }
let snapshot = initial
let initialized = false
let forcedLite = false
let reducedTransparency = false
let userPref: GlassPreference | null = null
let graphics: boolean | undefined
let checking = false
let probe: Promise<boolean> | undefined
const listeners = new Set<() => void>()

function eligible() {
  return graphics !== false && userPref !== 'off' && !forcedLite && !reducedTransparency &&
    getMotionEnabled() && typeof IntersectionObserver !== 'undefined' && !constrainedDevice(navigator)
}

// The engine draws on a detached canvas. A loss there never bubbles to window.
// Its public canRead binding is cleared before it removes the hosts' ready flags.
function watchEngine(engine: typeof import('@/components/liquid-glass/engine')) {
  const header = document.querySelector('header')
  if (!header) return
  const observer = new MutationObserver(() => {
    if (engine.canRead) return
    observer.disconnect()
    setGlassDegraded(true)
  })
  observer.observe(header, { subtree: true, attributeFilter: ['data-glass-ready'] })
}

async function upgrade() {
  try {
    if (!eligible()) return
    probe ??= checkGraphics()
    if (!(await probe)) {
      graphics = false
      return
    }
    // The preference can change while either the worker or the chunk is pending.
    if (!eligible()) return
    const engine = await import('@/components/liquid-glass/engine')
    if (!eligible()) return
    const renderer = engine.getGlassEngine()
    if (!renderer) {
      graphics = false
      return
    }
    // These controls are separated by design. A passing Saved button
    // must not fuse with the fixed header, or compile a new bridge shader.
    engine.COHESION.on = false
    prepareRenderer(renderer)
    // Event controls use this layer directly. Never expose a rejected lazy
    // import to React (a failed enhancement must leave native controls).
    await import('@/components/liquid-glass/glass-layer')
    if (!eligible()) return
    graphics = Boolean(engine.canRead)
    if (graphics) watchEngine(engine)
  } catch {
    graphics = false
  } finally {
    checking = false
    recompute()
  }
}

function recompute() {
  const enabled = userPref !== 'off'
  const allow = eligible()
  const mode = !enabled ? 'off' : reducedTransparency ? 'opaque' : allow && graphics ? 'webgl' : 'css'
  if (mode !== snapshot.mode || userPref !== snapshot.preference) {
    snapshot = { enabled, mode, preference: userPref }
    for (const listener of listeners) listener()
  }
  const root = document.documentElement
  root.dataset.glass = enabled ? 'on' : 'off'
  root.dataset.glassMode = mode
  if (allow && graphics === undefined && !checking) {
    checking = true
    // Probe alongside hydration and image decode, while the curtain is up.
    queueMicrotask(upgrade)
  }
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  // A URL may request less work, never bypass a failed probe or OS setting.
  forcedLite = document.documentElement.hasAttribute('data-campus-timed-out') ||
    new URLSearchParams(window.location.search).get('fx') === 'lite'
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    userPref = value === 'on' || value === 'off' ? value : null
  } catch {
    // Storage is optional.
  }
  const mq = window.matchMedia('(prefers-reduced-transparency: reduce)')
  reducedTransparency = mq.matches
  mq.addEventListener?.('change', (event) => {
    reducedTransparency = event.matches
    recompute()
  })
  subscribeMotion(recompute)
  window.addEventListener('webglcontextlost', () => setGlassDegraded(true), true)
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      userPref = event.newValue === 'on' || event.newValue === 'off' ? event.newValue : null
      recompute()
    }
  })

  recompute()
}

export function isGlassPreparing(): boolean {
  return checking && eligible()
}

export function getGlassStatus(): GlassStatus {
  ensureInit()
  return snapshot
}

export function setGlassEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return
  ensureInit()
  userPref = enabled ? 'on' : 'off'
  try {
    window.localStorage.setItem(STORAGE_KEY, userPref)
  } catch {
    // Still apply for this session.
  }
  recompute()
}

export function setGlassDegraded(degraded: boolean): void {
  if (typeof window === 'undefined') return
  ensureInit()
  graphics = degraded ? false : undefined
  recompute()
}

export function subscribeGlass(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  ensureInit()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useGlassStatus(): GlassStatus {
  return useSyncExternalStore(subscribeGlass, getGlassStatus, () => initial)
}
