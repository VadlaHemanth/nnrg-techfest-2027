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

function probeWebGL2(): boolean {
  if (typeof document === 'undefined') return true
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: true,
    })
    if (!gl) return false
    // CPU implementations can accept even a major-caveat probe, then block input
    // while compiling the glass programs. Do not retain or send a renderer string.
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const software = info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    )
    const ext = gl.getExtension('WEBGL_lose_context')
    if (ext) ext.loseContext()
    return !software
  } catch {
    return false
  }
}

function computeInitialMode(): FxMode {
  if (typeof window === 'undefined') return 'full'
  const override = getQueryOverride()
  if (override) return override
  if (degradedByPerf) return 'lite'

  try {
    if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) {
      return 'lite'
    }
  } catch {
    // ignore unsupported media query
  }

  const nav = navigator as Navigator & { deviceMemory?: number }
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory < 2) {
    return 'lite'
  }

  if (!probeWebGL2()) {
    return 'lite'
  }

  return 'full'
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  currentMode = computeInitialMode()

  // Downgrade gracefully if any WebGL canvas loses its context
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
  const override = getQueryOverride()
  const next: FxMode = override ?? (degraded ? 'lite' : computeInitialMode())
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
