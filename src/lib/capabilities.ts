import { probeGraphics } from './graphicsProbe'
import ProbeWorker from './graphics.worker?worker&inline'

// Keep the GPU probe local. Never store or transmit hardware identifiers.
export function constrainedDevice(nav: {
  deviceMemory?: number
  hardwareConcurrency?: number
  connection?: { saveData?: boolean }
}) {
  return Boolean(
    nav.connection?.saveData ||
    (nav.deviceMemory && nav.deviceMemory <= 2) ||
    (nav.hardwareConcurrency && nav.hardwareConcurrency <= 2),
  )
}

let supported: boolean | undefined
let checking = false
const listeners = new Set<() => void>()

export function onGraphicsReady(listener: () => void) {
  if (supported === undefined) listeners.add(listener)
}

function resolveGraphics(value: boolean) {
  supported = value
  for (const listener of listeners) listener()
  listeners.clear()
}

export function hasHardwareGlass() {
  if (supported !== undefined) return supported
  if (checking || typeof document === 'undefined') return false
  checking = true
  const fallback = () => {
    requestAnimationFrame(() => resolveGraphics(probeGraphics(document.createElement('canvas'))))
  }
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    fallback()
    return false
  }
  try {
    const worker = new ProbeWorker()
    const timeout = setTimeout(() => {
      worker.terminate()
      resolveGraphics(false)
    }, 3000)
    worker.onmessage = event => {
      clearTimeout(timeout)
      worker.terminate()
      resolveGraphics(event.data === true)
    }
    worker.onerror = event => {
      event.preventDefault()
      clearTimeout(timeout)
      worker.terminate()
      fallback()
    }
  } catch {
    fallback()
  }
  return false
}

export function defaultMotion() {
  if (typeof window === 'undefined') return true
  if (constrainedDevice(navigator)) return false
  // The explicit effects selector also lets the lightweight camera run without glass.
  const mode = new URLSearchParams(location.search).get('fx')
  return mode === 'lite' || mode === 'full' || hasHardwareGlass()
}

export function graphicsSettled(): Promise<void> {
  if (!checking || supported !== undefined) return Promise.resolve()
  return new Promise(resolve => onGraphicsReady(resolve))
}
