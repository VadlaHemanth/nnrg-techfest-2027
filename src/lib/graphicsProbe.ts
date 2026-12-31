// null = this canvas couldn't provide a context. Keep renderer details local.
export function probeGraphics(canvas: HTMLCanvasElement | OffscreenCanvas): boolean | null {
  let gl: WebGL2RenderingContext | null = null
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: true,
    }) as WebGL2RenderingContext | null
    if (!gl) return null
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return !info || !/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    )
  } catch {
    return gl ? false : null
  } finally {
    try {
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      // The browser may have already discarded the probe.
    }
  }
}
