import { constrainedDevice, hasHardwareGlass, onGraphicsReady } from './capabilities'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'
import { useSyncExternalStore } from 'react'

export type FxMode = 'full' | 'lite'

type Listener = () => void

let initialized = false
let currentMode: FxMode = 'full'
let degradedByPerf = false
const listeners = new Set<Listener>()

function notify() {
  for (const l of listeners) l()
}

function getQueryOverride(): FxMode | null {
  if (typeof window === 'undefined') return null
  try {
    const p = new URLSearchParams(window.location.search).get('fx')
    if (p === 'lite' || p === 'full') return p
  } catch {
    // ignore malformed URL
  }
  return null
}

function computeInitialMode(): FxMode {
  if (typeof window === 'undefined') return 'full'
  if (!getMotionEnabled() || degradedByPerf || constrainedDevice(navigator)) return 'lite'
  const override = getQueryOverride()
  if (override) return override

  try {
    if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) {
      return 'lite'
    }
  } catch {
    // ignore unsupported media query
  }

  return hasHardwareGlass() ? 'full' : 'lite'
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  currentMode = computeInitialMode()

  const update = () => {
    const next = computeInitialMode()
    if (next !== currentMode) {
      currentMode = next
      notify()
    }
  }
  subscribeMotion(update)
  onGraphicsReady(update)

  // Downgrade Liquid Glass gracefully if any WebGL canvas loses its context
  // while leaving lightweight CSS/DOM motion intact.
  window.addEventListener(
    'webglcontextlost',
    (ev) => {
      ev.preventDefault?.()
      if (currentMode !== 'lite') {
        currentMode = 'lite'
        degradedByPerf = true
        notify()
      }
    },
    true,
  )

  try {
    const mq = window.matchMedia('(prefers-reduced-transparency: reduce)')
    const onChange = () => {
      if (getQueryOverride()) return
      const next = computeInitialMode()
      if (next !== currentMode) {
        currentMode = next
        notify()
      }
    }
    mq.addEventListener?.('change', onChange)
  } catch {
    // ignore
  }
}

export function getFxMode(): FxMode {
  if (typeof window === 'undefined') return 'full'
  ensureInit()
  return currentMode
}

export function setFxDegraded(degraded: boolean): void {
  degradedByPerf = degraded
  if (typeof window === 'undefined') return
  ensureInit()
  const next = computeInitialMode()
  if (next !== currentMode) {
    currentMode = next
    notify()
  }
}

export function subscribeFx(listener: Listener): () => void {
  if (typeof window === 'undefined') return () => {}
  ensureInit()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useFxMode(): FxMode {
  return useSyncExternalStore(subscribeFx, getFxMode, () => 'full')
}
