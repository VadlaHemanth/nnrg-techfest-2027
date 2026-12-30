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

export function hasHardwareGlass() {
  if (supported !== undefined) return supported
  if (typeof document === 'undefined') return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2', {
      alpha: true,
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: true,
    })
    if (!gl) return (supported = false)
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const software =
      info &&
      /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    supported = !software
  } catch {
    supported = false
  }
  return supported
}

export function defaultMotion() {
  if (typeof window === 'undefined') return true
  if (constrainedDevice(navigator)) return false
  // The explicit effects selector also lets the lightweight camera run without glass.
  const mode = new URLSearchParams(location.search).get('fx')
  return mode === 'lite' || mode === 'full' || hasHardwareGlass()
}
