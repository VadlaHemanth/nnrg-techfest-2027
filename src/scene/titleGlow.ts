import { isTitleVisible, subscribeSceneProgress } from './sceneStore'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

interface QACounters {
  glowActivations: number
  starsSpawned: number
  ambientStarsSpawned: number
  ambientActive: boolean
  hoverActive: boolean
  rafActive: boolean
  armed: boolean
  inkReady: boolean
  inkPixelsHit: number
  maskBlocked: number
}

declare global {
  interface Window {
    __nnrgQA?: QACounters
  }
}

export interface TitleGlowController {
  rebuildGeometry: () => void
  destroy: () => void
}

interface PinpointStar {
  x: number
  y: number
  vx: number
  vy: number
  tail: number
  core: number
  birth: number
  life: number
  fromHover: boolean
}

export function createTitleGlow(opts: {
  container: HTMLElement
  visualCanvas: HTMLCanvasElement
  titleEl: HTMLElement
  maskUrl: string
  getWorldRect: () => DOMRect
}): TitleGlowController {
  const { container, visualCanvas, titleEl, maskUrl, getWorldRect } = opts
  const ctx = visualCanvas.getContext('2d')

  const isQa =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('qa') === '1'
  const qa: QACounters = {
    glowActivations: 0,
    starsSpawned: 0,
    ambientStarsSpawned: 0,
    ambientActive: false,
    hoverActive: false,
    rafActive: false,
    armed: false,
    inkReady: false,
    inkPixelsHit: 0,
    maskBlocked: 0,
  }
  if (isQa) window.__nnrgQA = qa

  const fine = matchMedia('(hover: hover) and (pointer: fine)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ink = document.createElement('canvas')
  const mask = ink.getContext('2d', { willReadFrequently: true })
  const sky = new Image()

  let destroyed = false
  let pixels: Uint8ClampedArray | undefined
  let inkPoints: Array<[number, number]> = []
  let cssW = 0
  let cssH = 0
  let dpr = 1
  let frame = 0
  let lastScroll = -Infinity
  let lastMove = -Infinity
  let lastFrame = 0
  let nextAmbientSpawn = 0
  let lastHoverSpawn = -Infinity
  let hoverRunning = false
  let x = 0
  let y = 0
  let aimX = 0
  let aimY = 0
  let rect: DOMRect | undefined
  let stars: PinpointStar[] = []

  function clearHover() {
    hoverRunning = false
    lastMove = -Infinity
    qa.hoverActive = false
  }

  function stopLoop() {
    cancelAnimationFrame(frame)
    frame = 0
    qa.rafActive = false
    qa.ambientActive = false
    clearHover()
    stars = []
    ctx?.clearRect(0, 0, visualCanvas.width, visualCanvas.height)
  }

  function painted(px: number, py: number): boolean {
    if (!pixels) return false
    const u = Math.floor(px * dpr)
    const v = Math.floor(py * dpr)
    return (
      u >= 0 &&
      u < ink.width &&
      v >= 0 &&
      v < ink.height &&
      pixels[(u + v * ink.width) * 4 + 3] > 220
    )
  }

  // Mask and hit-test the exact same raster (letter ink intersected with sky roofline mask).
  function rebuildGeometry() {
    stopLoop()
    if (destroyed || !ctx || !mask || !qa.armed || !sky.naturalWidth) return
    rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    cssW = rect.width
    cssH = rect.height
    dpr = Math.min(2, devicePixelRatio || 1)
    ink.width = visualCanvas.width = Math.ceil(cssW * dpr)
    ink.height = visualCanvas.height = Math.ceil(cssH * dpr)
    visualCanvas.style.width = `${ink.width / dpr}px`
    visualCanvas.style.height = `${ink.height / dpr}px`
    mask.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    mask.clearRect(0, 0, cssW, cssH)

    for (const line of titleEl.querySelectorAll<HTMLElement>('[data-title-line]')) {
      const box = line.getBoundingClientRect()
      const baseline = line.lastElementChild!.getBoundingClientRect().top
      const style = getComputedStyle(line)
      mask.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      mask.letterSpacing = style.letterSpacing
      mask.fillStyle = '#000'
      mask.fillText(line.textContent.trim(), box.left - rect.left, baseline - rect.top)
    }

    const world = getWorldRect()
    mask.globalCompositeOperation = 'destination-in'
    mask.drawImage(sky, world.left - rect.left, world.top - rect.top, world.width, world.height)
    mask.globalCompositeOperation = 'source-over'
    pixels = mask.getImageData(0, 0, ink.width, ink.height).data

    // Pre-sample interior ink coordinates so pinpoint falling stars always originate inside visible letters.
    inkPoints = []
    const stepX = Math.max(4, Math.floor(cssW / 54))
    const stepY = Math.max(4, Math.floor(cssH / 26))
    for (let py = 3; py < cssH - 3; py += stepY) {
      for (let px = 3; px < cssW - 3; px += stepX) {
        if (painted(px, py)) inkPoints.push([px, py])
      }
    }

    qa.inkReady = inkPoints.length > 0
    if (qa.inkReady && !document.hidden) {
      lastFrame = performance.now()
      nextAmbientSpawn = lastFrame + 160
      startLoop()
    }
  }

  function spawnPinpointStar(now: number, sx: number, sy: number, fromHover: boolean) {
    // Crisp falling diagonal streak (60°-82° downward-right or slight left variance)
    const dir = Math.random() < 0.78 ? 1 : -1
    const angle = (Math.PI / 180) * (fromHover ? 58 + Math.random() * 20 : 62 + Math.random() * 18)
    const speed = (fromHover ? 72 : 52) + Math.random() * 44
    stars.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * speed * dir,
      vy: Math.sin(angle) * speed,
      tail: (fromHover ? 18 : 15) + Math.random() * 18,
      core: (fromHover ? 1.25 : 1.0) + Math.random() * 1.15,
      birth: now,
      life: (fromHover ? 320 : 380) + Math.random() * 220,
      fromHover,
    })
    if (stars.length > 18) stars.shift()
    if (fromHover) qa.starsSpawned++
    else qa.ambientStarsSpawned++
  }

  function draw(now: number) {
    if (destroyed || !ctx || !qa.armed || !qa.inkReady || document.hidden) {
      stopLoop()
      return
    }
    const dt = Math.min(48, Math.max(8, now - lastFrame)) / 1000
    lastFrame = now

    // Periodically spawn tiny ambient falling shooting stars inside visible letter ink
    if (now >= nextAmbientSpawn && inkPoints.length > 0) {
      const [sx, sy] = inkPoints[Math.floor(Math.random() * inkPoints.length)]
      spawnPinpointStar(now, sx, sy, false)
      nextAmbientSpawn = now + 250 + Math.random() * 260
    }

    ctx.clearRect(0, 0, cssW, cssH)

    // 1. Living moving ruby/rose-crimson gradient shimmer gliding smoothly across letter ink
    ctx.save()
    const phase = ((now % 5400) / 5400) * 2 - 0.5
    const gx0 = cssW * (phase - 0.45)
    const gx1 = cssW * (phase + 0.55)
    const sheen = ctx.createLinearGradient(gx0, 0, gx1, cssH * 0.85)
    sheen.addColorStop(0, 'rgba(69, 13, 32, 0)')
    sheen.addColorStop(0.28, 'rgba(153, 20, 47, 0.34)')
    sheen.addColorStop(0.48, 'rgba(255, 83, 103, 0.54)')
    sheen.addColorStop(0.56, 'rgba(255, 178, 192, 0.48)')
    sheen.addColorStop(0.74, 'rgba(166, 25, 46, 0.30)')
    sheen.addColorStop(1, 'rgba(69, 13, 32, 0)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, cssW, cssH)

    // Secondary soft counter-drift warm ember glow so letters always feel subtly alive
    const drift = 0.5 + 0.42 * Math.sin(now * 0.00075)
    const orb = ctx.createRadialGradient(
      cssW * drift,
      cssH * 0.48,
      0,
      cssW * drift,
      cssH * 0.48,
      Math.max(cssW * 0.34, 140),
    )
    orb.addColorStop(0, 'rgba(255, 107, 129, 0.30)')
    orb.addColorStop(0.5, 'rgba(181, 20, 56, 0.16)')
    orb.addColorStop(1, 'rgba(69, 13, 32, 0)')
    ctx.fillStyle = orb
    ctx.fillRect(0, 0, cssW, cssH)

    // 2. Desktop hover luminous cursor light inside letter ink
    const hoverAge = now - lastMove
    if (hoverRunning && hoverAge < 480) {
      const ease = 1 - Math.exp(-(dt * 1000) / 86)
      x += (aimX - x) * ease
      y += (aimY - y) * ease
      const alpha = Math.max(0, 1 - Math.max(0, hoverAge - 80) / 400)
      ctx.save()
      ctx.globalAlpha = alpha
      const light = ctx.createRadialGradient(x, y, 0, x, y, 88)
      light.addColorStop(0, 'rgba(255, 152, 168, 0.85)')
      light.addColorStop(0.38, 'rgba(247, 24, 64, 0.52)')
      light.addColorStop(1, 'rgba(213, 11, 48, 0)')
      ctx.fillStyle = light
      ctx.fillRect(x - 88, y - 88, 176, 176)
      ctx.restore()
    } else if (hoverRunning) {
      clearHover()
    }

    // 3. Delicate pinpoint falling shooting stars ("zap zap") — 1-2.2px core + whisper-thin diagonal tail
    let alive = 0
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i]
      const age = (now - s.birth) / s.life
      if (age < 0 || age >= 1) continue
      stars[alive++] = s
      const env = Math.sin(age * Math.PI)
      const elapsedSec = (now - s.birth) / 1000
      const hx = s.x + s.vx * elapsedSec
      const hy = s.y + s.vy * elapsedSec
      const speed = Math.hypot(s.vx, s.vy) || 1
      const tx = hx - (s.vx / speed) * s.tail * (0.45 + 0.55 * env)
      const ty = hy - (s.vy / speed) * s.tail * (0.45 + 0.55 * env)

      // Whisper-thin luminous streak tail
      const streak = ctx.createLinearGradient(tx, ty, hx, hy)
      streak.addColorStop(0, 'rgba(255, 118, 140, 0)')
      streak.addColorStop(0.65, `rgba(255, 164, 182, ${(0.55 * env).toFixed(3)})`)
      streak.addColorStop(1, `rgba(255, 250, 252, ${(0.95 * env).toFixed(3)})`)
      ctx.strokeStyle = streak
      ctx.lineWidth = s.fromHover ? 1.15 : 0.95
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(hx, hy)
      ctx.stroke()

      // Subtle rose pinpoint halo
      const halo = ctx.createRadialGradient(hx, hy, 0, hx, hy, s.core * 2.8)
      halo.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * env).toFixed(3)})`)
      halo.addColorStop(0.45, `rgba(255, 130, 152, ${(0.58 * env).toFixed(3)})`)
      halo.addColorStop(1, 'rgba(255, 83, 103, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(hx, hy, s.core * 2.8, 0, Math.PI * 2)
      ctx.fill()

      // Crisp 1-2.2px white pinpoint core
      ctx.fillStyle = `rgba(255, 252, 253, ${(0.98 * env).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(hx, hy, s.core, 0, Math.PI * 2)
      ctx.fill()
    }
    stars.length = alive
    ctx.restore()

    // Strictly clip EVERYTHING (gradient, hover glow, and pinpoint stars) to visible letter ink above roofline
    ctx.save()
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(ink, 0, 0, cssW, cssH)
    ctx.restore()

    frame = requestAnimationFrame(draw)
  }

  function startLoop() {
    if (frame || destroyed || !qa.armed || !qa.inkReady || document.hidden) return
    lastFrame = performance.now()
    qa.rafActive = true
    qa.ambientActive = true
    frame = requestAnimationFrame(draw)
  }

  function onMove(e: PointerEvent) {
    const now = performance.now()
    if (
      !fine.matches ||
      !e.isTrusted ||
      e.pointerType !== 'mouse' ||
      e.buttons ||
      document.hidden ||
      !qa.armed ||
      !qa.inkReady ||
      !rect ||
      now - lastScroll < 140
    ) {
      clearHover()
      return
    }
    if (!e.movementX && !e.movementY) return
    const px = e.clientX - rect.left
    const py = e.clientY - rect.top
    if (!painted(px, py)) {
      qa.maskBlocked++
      clearHover()
      return
    }
    qa.inkPixelsHit++
    if (!hoverRunning) {
      hoverRunning = true
      qa.hoverActive = true
      qa.glowActivations++
      x = px
      y = py
    }
    if (now - lastHoverSpawn > 95) {
      spawnPinpointStar(now, px, py, true)
      // Optional crisp companion pinpoint slightly offset inside same letter
      const ox = px + (Math.random() - 0.5) * 26
      const oy = py + (Math.random() - 0.5) * 18
      if (painted(ox, oy)) spawnPinpointStar(now + 28, ox, oy, true)
      lastHoverSpawn = now
    }
    aimX = px
    aimY = py
    lastMove = now
    startLoop()
  }

  function onScroll() {
    lastScroll = performance.now()
    clearHover()
  }

  function onVisibility() {
    if (document.hidden) stopLoop()
    else if (qa.armed && qa.inkReady) startLoop()
  }

  function syncArmed() {
    const next = getMotionEnabled() && !reduced.matches && isTitleVisible()
    if (qa.armed === next) {
      if (next && qa.inkReady && !frame && !document.hidden) startLoop()
      return
    }
    qa.armed = next
    qa.inkReady = false
    rect = undefined
    if (next) {
      rebuildGeometry()
      if (fine.matches) window.addEventListener('pointermove', onMove)
    } else {
      stopLoop()
      window.removeEventListener('pointermove', onMove)
    }
  }

  sky.onload = rebuildGeometry
  sky.src = maskUrl
  const unsubProgress = subscribeSceneProgress(syncArmed)
  const unsubMotion = subscribeMotion(syncArmed)
  fine.addEventListener('change', syncArmed)
  reduced.addEventListener('change', syncArmed)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('blur', clearHover)
  window.addEventListener('touchstart', clearHover, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  document.documentElement.addEventListener('mouseleave', clearHover)
  syncArmed()

  return {
    rebuildGeometry,
    destroy() {
      destroyed = true
      stopLoop()
      unsubProgress()
      unsubMotion()
      fine.removeEventListener('change', syncArmed)
      reduced.removeEventListener('change', syncArmed)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('blur', clearHover)
      window.removeEventListener('touchstart', clearHover)
      document.removeEventListener('visibilitychange', onVisibility)
      document.documentElement.removeEventListener('mouseleave', clearHover)
      if (window.__nnrgQA === qa) delete window.__nnrgQA
    },
  }
}
