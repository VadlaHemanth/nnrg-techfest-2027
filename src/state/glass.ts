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
let lifetime = new AbortController()
const listeners = new Set<() => void>()

function eligible() {
  return !lifetime.signal.aborted && graphics !== false && userPref !== 'off' && !forcedLite && !reducedTransparency &&
    getMotionEnabled() && typeof IntersectionObserver !== 'undefined' && !constrainedDevice(navigator)
}

async function upgrade() {
  try {
    if (!eligible()) return
    probe ??= checkGraphics(lifetime.signal)
    if (!(await probe)) {
      graphics = false
      return
    }
    // The preference can change while either the worker or the chunk is pending.
    if (!eligible()) return
    const engine = await import('@/components/liquid-glass/engine')
    if (!eligible()) return
    const renderer = engine.getGlassEngine({
      signal: lifetime.signal,
      preparing: () => document.documentElement.hasAttribute('data-campus-loading'),
      // This detached canvas can be lost before a single ready attribute exists.
      onLoss: () => setGlassDegraded(true),
      // Our controls announce the parts they need. Skip speculative all-feature shaders.
      precompileAll: false,
    })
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
  } catch {
    graphics = false
  } finally {
    checking = false
    if (graphics === false) lifetime.abort()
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
  // A discarded document can overlap the next page's GPU startup. A cached
  // document needs its existing surfaces again when the user returns.
  window.addEventListener('pagehide', event => {
    if (!event.persisted) lifetime.abort()
  })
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
  if (degraded) lifetime.abort()
  else if (lifetime.signal.aborted) {
    lifetime = new AbortController()
    probe = undefined
  }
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
