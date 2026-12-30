// Return a capability bit only. Do not expose or persist the renderer name.
export function probeGraphics(canvas: HTMLCanvasElement | OffscreenCanvas) {
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: true,
    }) as WebGL2RenderingContext | null
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const software =
      info &&
      /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return !software
  } catch {
    return false
  }
}
