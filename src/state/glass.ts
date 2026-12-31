import { useSyncExternalStore } from 'react'
import { constrainedDevice, hasHardwareGlass, isGraphicsSettled, onGraphicsReady } from '@/lib/capabilities'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

export type GlassPreference = 'on' | 'off'
export type GlassReason =
  | 'supported'
  | 'checking'
  | 'unsupported'
  | 'reduced-motion'
  | 'reduced-transparency'
  | 'constrained'
  | 'context-lost'
  | 'forced-lite'

export interface GlassStatus {
  /** Whether genuine WebGL2 Liquid Glass is actively enabled right now. */
  enabled: boolean
  /** Whether this device/browser can run genuine Liquid Glass when switched On. */
  supported: boolean
  /** Whether the async hardware GPU probe is still in flight. */
  checking: boolean
  /** Persisted user preference ('on' | 'off' | null for auto). */
  preference: GlassPreference | null
  reason: GlassReason
}

const STORAGE_KEY = 'nnrg.glass.v1'
type Listener = () => void

let initialized = false
let initialOverride: 'full' | 'lite' | null = null
let userPref: GlassPreference | null = null
let degradedByLoss = false
let osReducedTransparency = false
let snapshot: GlassStatus = {
  enabled: false,
  supported: false,
  checking: false,
  preference: null,
  reason: 'unsupported',
}

const listeners = new Set<Listener>()

function notify() {
  for (const l of listeners) l()
}

function readStored(): GlassPreference | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    return v === 'on' || v === 'off' ? v : null
  } catch {
    return null
  }
}

function getQueryOverride(): 'full' | 'lite' | null {
  if (typeof window === 'undefined') return null
  try {
    const p = new URLSearchParams(window.location.search).get('fx')
    if (p === 'full' || p === 'lite') return p
  } catch {
    // ignore malformed URL
  }
  return null
}

function syncHtmlAttr(status: GlassStatus) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.glass = status.enabled
    ? 'on'
    : status.supported
      ? 'off'
      : status.checking
        ? 'checking'
        : 'unavailable'
}

function computeStatus(): GlassStatus {
  if (typeof window === 'undefined') {
    return {
      enabled: false,
      supported: false,
      checking: false,
      preference: null,
      reason: 'unsupported',
    }
  }

  const override = getQueryOverride() ?? initialOverride
  if (override === 'lite') {
    return {
      enabled: false,
      supported: false,
      checking: false,
      preference: userPref,
      reason: 'forced-lite',
    }
  }

  if (degradedByLoss) {
    return {
      enabled: false,
      supported: false,
      checking: false,
      preference: userPref,
      reason: 'context-lost',
    }
  }

  if (!getMotionEnabled()) {
    return {
      enabled: false,
      supported: false,
      checking: false,
      preference: userPref,
      reason: 'reduced-motion',
    }
  }

  if (osReducedTransparency && override !== 'full') {
    return {
      enabled: false,
      supported: false,
      checking: false,
      preference: userPref,
      reason: 'reduced-transparency',
    }
  }

  if (constrainedDevice(navigator) && override !== 'full') {
    return {
      enabled: false,
      supported: false,
      checking: false,
      preference: userPref,
      reason: 'constrained',
    }
  }

  if (override === 'full') {
    const enabled = userPref !== 'off'
    return {
      enabled,
      supported: true,
      checking: false,
      preference: userPref,
      reason: 'supported',
    }
  }

  const hw = hasHardwareGlass()
  const settled = isGraphicsSettled()
  if (!settled) {
    return {
      enabled: false,
      supported: false,
      checking: true,
      preference: userPref,
      reason: 'checking',
    }
  }

  if (!hw) {
    return {
      enabled: false,
      supported: false,
      checking: false,
      preference: userPref,
      reason: 'unsupported',
    }
  }

  const enabled = userPref !== 'off'
  return {
    enabled,
    supported: true,
    checking: false,
    preference: userPref,
    reason: 'supported',
  }
}

function recompute() {
  const next = computeStatus()
  if (
    next.enabled !== snapshot.enabled ||
    next.supported !== snapshot.supported ||
    next.checking !== snapshot.checking ||
    next.preference !== snapshot.preference ||
    next.reason !== snapshot.reason
  ) {
    snapshot = next
    syncHtmlAttr(snapshot)
    notify()
  } else {
    syncHtmlAttr(snapshot)
  }
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  initialOverride = getQueryOverride()
  userPref = readStored()

  try {
    const mq = window.matchMedia('(prefers-reduced-transparency: reduce)')
    osReducedTransparency = mq.matches
    mq.addEventListener?.('change', (e) => {
      osReducedTransparency = e.matches
      recompute()
    })
  } catch {
    osReducedTransparency = false
  }

  subscribeMotion(recompute)
  onGraphicsReady(recompute)

  window.addEventListener(
    'webglcontextlost',
    (ev) => {
      ev.preventDefault?.()
      if (!degradedByLoss) {
        degradedByLoss = true
        recompute()
      }
    },
    true,
  )

  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) {
      userPref = ev.newValue === 'on' || ev.newValue === 'off' ? ev.newValue : null
      recompute()
    }
  })

  snapshot = computeStatus()
  syncHtmlAttr(snapshot)
}

export function getGlassStatus(): GlassStatus {
  if (typeof window === 'undefined') return snapshot
  ensureInit()
  return snapshot
}

export function setGlassEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return
  ensureInit()
  if (!snapshot.supported && enabled) return
  userPref = enabled ? 'on' : 'off'
  try {
    window.localStorage.setItem(STORAGE_KEY, userPref)
  } catch {
    // storage optional
  }
  recompute()
}

export function setGlassDegraded(degraded: boolean): void {
  degradedByLoss = degraded
  if (typeof window === 'undefined') return
  ensureInit()
  recompute()
}

export function subscribeGlass(listener: Listener): () => void {
  if (typeof window === 'undefined') return () => {}
  ensureInit()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useGlassStatus(): GlassStatus {
  return useSyncExternalStore(subscribeGlass, getGlassStatus, () => snapshot)
}
