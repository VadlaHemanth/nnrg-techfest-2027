import { isInHoldWindow, subscribeSceneProgress } from './sceneStore'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

interface QACounters {
  glowActivations: number
  starsSpawned: number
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
    rafActive: false,
    armed: false,
    inkReady: false,
    inkPixelsHit: 0,
    maskBlocked: 0,
  }
  if (isQa) window.__nnrgQA = qa

  const fine = matchMedia('(hover: hover) and (pointer: fine)')
  const ink = document.createElement('canvas')
  const mask = ink.getContext('2d', { willReadFrequently: true })
  const sky = new Image()
  let destroyed = false
  let pixels: Uint8ClampedArray | undefined
  let dpr = 1
  let frame = 0
  let lastScroll = -Infinity
  let lastMove = -Infinity
  let lastFrame = 0
  let lastTrail = -Infinity
  let x = 0,
    y = 0,
    aimX = 0,
    aimY = 0
  let rect: DOMRect | undefined
  let stars: { x: number; y: number; birth: number; radius: number }[] = []
  let trail: { x: number; y: number; dir: number; birth: number } | undefined

  function clear() {
    cancelAnimationFrame(frame)
    frame = 0
    qa.rafActive = false
    stars = []
    trail = undefined
    ctx?.clearRect(0, 0, visualCanvas.width, visualCanvas.height)
  }

  // Mask and hit-test the same raster. Only measure at rest, never in zoomed coordinates.
  function rebuildGeometry() {
    clear()
    if (destroyed || !ctx || !mask || !qa.armed || !sky.naturalWidth) return
    rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    dpr = Math.min(2, devicePixelRatio)
    ink.width = visualCanvas.width = Math.ceil(rect.width * dpr)
    ink.height = visualCanvas.height = Math.ceil(rect.height * dpr)
    visualCanvas.style.width = `${ink.width / dpr}px`
    visualCanvas.style.height = `${ink.height / dpr}px`
    mask.scale(dpr, dpr)
    ctx.scale(dpr, dpr)
    for (const line of titleEl.querySelectorAll<HTMLElement>('[data-title-line]')) {
      const box = line.getBoundingClientRect()
      const baseline = line.lastElementChild!.getBoundingClientRect().top
      const style = getComputedStyle(line)
      mask.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      mask.letterSpacing = style.letterSpacing
      mask.fillText(line.textContent.trim(), box.left - rect.left, baseline - rect.top)
    }
    const world = getWorldRect()
    mask.globalCompositeOperation = 'destination-in'
    mask.drawImage(sky, world.left - rect.left, world.top - rect.top, world.width, world.height)
    pixels = mask.getImageData(0, 0, ink.width, ink.height).data
    qa.inkReady = true
  }

  function painted(px: number, py: number) {
    const u = Math.floor(px * dpr),
      v = Math.floor(py * dpr)
    return (
      pixels &&
      u >= 0 &&
      u < ink.width &&
      v >= 0 &&
      v < ink.height &&
      pixels[(u + v * ink.width) * 4 + 3] > 220
    )
  }

  function draw(now: number) {
    if (!ctx || now - lastMove >= 520) return clear()
    const t = 1 - Math.exp(-(now - lastFrame) / 92)
    lastFrame = now
    x += (aimX - x) * t
    y += (aimY - y) * t
    ctx.clearRect(0, 0, visualCanvas.width, visualCanvas.height)
    ctx.save()
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, now - lastMove - 90) / 430)
    const light = ctx.createRadialGradient(x, y, 0, x, y, 85)
    light.addColorStop(0, 'rgba(255,99,117,.82)')
    light.addColorStop(0.4, 'rgba(247,24,64,.5)')
    light.addColorStop(1, 'rgba(213,11,48,0)')
    ctx.fillStyle = light
    ctx.fillRect(x - 85, y - 85, 170, 170)
    if (trail) {
      const age = (now - trail.birth) / 300
      if (age > 1) trail = undefined
      else {
        const head = trail.x + trail.dir * age * 55
        const tail = head - trail.dir * 42
        const line = ctx.createLinearGradient(tail, 0, head, 0)
        line.addColorStop(0, 'rgba(255,83,103,0)')
        line.addColorStop(1, `rgba(255,255,255,${1 - age})`)
        ctx.strokeStyle = line
        ctx.beginPath()
        ctx.moveTo(tail, trail.y + 3)
        ctx.lineTo(head, trail.y)
        ctx.stroke()
      }
    }
    for (const s of stars) {
      const age = (now - s.birth) / 395
      if (age < 0 || age > 1) continue
      const r = s.radius * Math.sin(age * Math.PI)
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.shadowBlur = 5
      ctx.shadowColor = '#ff899b'
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.moveTo(0, -r)
      for (let i = 0; i < 4; ++i) {
        ctx.quadraticCurveTo(r * 0.11, -r * 0.11, r, 0)
        ctx.rotate(Math.PI / 2)
      }
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
    ctx.save()
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(ink, 0, 0, ink.width / dpr, ink.height / dpr)
    ctx.restore()
    frame = requestAnimationFrame(draw)
  }

  function onMove(e: PointerEvent) {
    const now = performance.now()
    if (
      !e.isTrusted ||
      e.pointerType !== 'mouse' ||
      e.buttons ||
      document.hidden ||
      !qa.armed ||
      !rect ||
      now - lastScroll < 160
    )
      return clear()
    if (!e.movementX && !e.movementY) return
    const px = e.clientX - rect.left,
      py = e.clientY - rect.top
    if (!painted(px, py)) {
      qa.maskBlocked++
      return clear()
    }
    qa.inkPixelsHit++
    if (!frame) {
      qa.glowActivations++
      lastFrame = now
      x = px
      y = py
    } else if (now - lastTrail > 800 && Math.abs(px - aimX) / Math.max(8, now - lastMove) > 0.7) {
      trail = { x: px, y: py, dir: Math.sign(px - aimX), birth: now }
      lastTrail = now
    }
    if (!stars.length || now - stars[0].birth > 215) {
      stars = []
      for (const [dx, dy, radius] of [
        [0, 0, 7],
        [-15, 9, 4],
        [21, -11, 5],
      ]) {
        const sx = painted(px + dx, py + dy) ? px + dx : px - dx * 0.5
        const sy = painted(px + dx, py + dy) ? py + dy : py - dy * 0.5
        if (!painted(sx, sy)) continue
        stars.push({ x: sx, y: sy, birth: now + stars.length * 38, radius })
        qa.starsSpawned++
      }
    }
    aimX = px
    aimY = py
    lastMove = now
    if (!frame) frame = requestAnimationFrame(draw)
    qa.rafActive = true
  }

  function onScroll() {
    lastScroll = performance.now()
    clear()
  }

  function syncArmed() {
    const next = fine.matches && getMotionEnabled() && isInHoldWindow()
    if (qa.armed === next) return
    qa.armed = next
    qa.inkReady = false
    rect = undefined
    if (next) {
      rebuildGeometry()
      window.addEventListener('pointermove', onMove)
    } else {
      clear()
      window.removeEventListener('pointermove', onMove)
    }
  }

  sky.onload = rebuildGeometry
  sky.src = maskUrl
  const unsubProgress = subscribeSceneProgress(syncArmed)
  const unsubMotion = subscribeMotion(syncArmed)
  fine.addEventListener('change', syncArmed)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('blur', clear)
  window.addEventListener('touchstart', clear, { passive: true })
  document.addEventListener('visibilitychange', clear)
  document.documentElement.addEventListener('mouseleave', clear)
  syncArmed()
  return {
    rebuildGeometry,
    destroy() {
      destroyed = true
      clear()
      unsubProgress()
      unsubMotion()
      fine.removeEventListener('change', syncArmed)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('blur', clear)
      window.removeEventListener('touchstart', clear)
      document.removeEventListener('visibilitychange', clear)
      document.documentElement.removeEventListener('mouseleave', clear)
      if (window.__nnrgQA === qa) delete window.__nnrgQA
    },
  }
}
