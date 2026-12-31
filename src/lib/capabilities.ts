import { probeGraphics } from './graphicsProbe'
import ProbeWorker from './graphics.worker?worker&inline'

// deviceMemory is rounded and clamped. A 2 GiB bucket alone doesn't tell us
// how a modern multi-core phone will draw. These hints only select a renderer.
export function constrainedDevice(nav: {
  deviceMemory?: number
  hardwareConcurrency?: number
  connection?: { saveData?: boolean }
}) {
  const cores = nav.hardwareConcurrency || 0
  const memory = nav.deviceMemory || Infinity
  return Boolean(
    nav.connection?.saveData ||
    memory <= 1 ||
    (cores > 0 && cores <= 2) ||
    (memory <= 2 && cores <= 4),
  )
}

function probeOnPage() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  return probeGraphics(canvas) === true
}

// Some browsers expose OffscreenCanvas but cannot create WebGL2 in a
// worker. Check the page once in that case, never after software or timeout.
export async function checkGraphics(): Promise<boolean> {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    return probeOnPage()
  }
  try {
    const result = await new Promise<boolean | null>((resolve) => {
      const worker = new ProbeWorker()
      const finish = (value: boolean | null) => {
        clearTimeout(timeout)
        worker.terminate()
        resolve(value)
      }
      const timeout = setTimeout(() => finish(false), 2000)
      worker.onmessage = event => finish(event.data)
      worker.onerror = event => {
        event.preventDefault()
        finish(null)
      }
    })
    return result ?? probeOnPage()
  } catch {
    return probeOnPage()
  }
}

export function defaultMotion() {
  return true
}
