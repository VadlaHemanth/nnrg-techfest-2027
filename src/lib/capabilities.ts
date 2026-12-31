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
    }, 2000)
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

export function isGraphicsSettled() {
  return supported !== undefined
}

export function defaultMotion() {
  if (typeof window === 'undefined') return true
  // Lightweight CSS/DOM hero and section motion defaults ON even on older or
  // constrained phones (respecting OS prefers-reduced-motion and failure safeguards).
  // Hardware WebGL2 Liquid Glass remains independently gated on hasHardwareGlass()
  // and !constrainedDevice().
  return true
}

export function graphicsSettled(maxWaitMs = 240): Promise<void> {
  if (!checking || supported !== undefined) return Promise.resolve()
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, maxWaitMs)
    onGraphicsReady(finish)
  })
}
