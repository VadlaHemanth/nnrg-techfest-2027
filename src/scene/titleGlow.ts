import { isInHoldWindow, subscribeSceneProgress } from './sceneStore'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

interface Pinprick {
  x: number
  y: number
  born: number
  life: number
  size: number
  rot: number
}

interface ShootingStar {
  x: number
  y: number
  vx: number
  vy: number
  born: number
  life: number
}

interface QACounters {
  glowActivations: number
  starsSpawned: number
  rafActive: boolean
  armed: boolean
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
    inkPixelsHit: 0,
    maskBlocked: 0,
  }
  if (isQa) window.__nnrgQA = qa

  const finePointerMq = window.matchMedia('(hover: hover) and (pointer: fine)')

  // Offscreen ink hit-test + destination-in mask canvas
  const inkCanvas = document.createElement('canvas')
  const inkCtx = inkCanvas.getContext('2d', { willReadFrequently: true })
  let inkData: Uint8ClampedArray | null = null
  let inkW = 0
  let inkH = 0
  let dpr = 1
  let capHeight = 64

  // Quarter-scale campus alpha mask (loaded lazily once)
  let maskData: Uint8ClampedArray | null = null
  let maskW = 0
  let maskH = 0
  const maskImg = new Image()
  maskImg.decoding = 'async'
  maskImg.crossOrigin = 'anonymous'
  maskImg.onload = () => {
    const c = document.createElement('canvas')
    c.width = maskImg.naturalWidth
    c.height = maskImg.naturalHeight
    const mctx = c.getContext('2d', { willReadFrequently: true })
    if (!mctx) return
    mctx.drawImage(maskImg, 0, 0)
    maskW = c.width
    maskH = c.height
    maskData = mctx.getImageData(0, 0, maskW, maskH).data
  }
  maskImg.src = maskUrl

  let destroyed = false
  let armed = false
  let lastScrollAt = -Infinity
  let rafId = 0
  let lastFrameAt = 0

  // Pointer tracking state
  let lastClientX: number | null = null
  let lastClientY: number | null = null
  let insideInk = false
  let glowAlpha = 0
  let targetX = 0
  let targetY = 0
  let lagX = 0
  let lagY = 0
  let velX = 0
  let velY = 0
  let lastMoveAt = 0
  let lastSampleX = 0
  let lastSampleY = 0
  let lastSampleAt = 0
  let lastPrickAt = 0
  let lastStarAt = -Infinity
  let pinpricks: Pinprick[] = []
  let star: ShootingStar | null = null

  function clearImmediate() {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    qa.rafActive = false
    insideInk = false
    glowAlpha = 0
    pinpricks = []
    star = null
    velX = 0
    velY = 0
    if (ctx) {
      ctx.clearRect(0, 0, visualCanvas.width, visualCanvas.height)
    }
  }

  function rebuildGeometry() {
    if (destroyed || !ctx || !inkCtx) return
    const cRect = container.getBoundingClientRect()
    if (cRect.width < 10 || cRect.height < 10) return

    dpr = Math.min(window.devicePixelRatio || 1, 2)
    inkW = Math.round(cRect.width * dpr)
    inkH = Math.round(cRect.height * dpr)

    visualCanvas.width = inkW
    visualCanvas.height = inkH
    visualCanvas.style.width = `${cRect.width}px`
    visualCanvas.style.height = `${cRect.height}px`

    inkCanvas.width = inkW
    inkCanvas.height = inkH
    inkCtx.setTransform(1, 0, 0, 1, 0, 0)
    inkCtx.clearRect(0, 0, inkW, inkH)

    const spans = Array.from(titleEl.querySelectorAll<HTMLElement>('[data-title-line]'))
    if (spans.length === 0) return

    inkCtx.save()
    inkCtx.scale(dpr, dpr)
    inkCtx.fillStyle = '#ffffff'
    inkCtx.textBaseline = 'alphabetic'
    inkCtx.textAlign = 'left'

    const refStyle = window.getComputedStyle(spans[0])
    const fontSize = parseFloat(refStyle.fontSize) || 96
    const fontFamily = refStyle.fontFamily || '"Archivo Black", sans-serif'
    const font = `400 ${fontSize}px ${fontFamily}`
    inkCtx.font = font

    const hMetric = inkCtx.measureText('H')
    capHeight = hMetric.actualBoundingBoxAscent || fontSize * 0.72

    for (const span of spans) {
      const text = (span.textContent || '').trim()
      if (!text) continue
      const sr = span.getBoundingClientRect()
      const sx = sr.left - cRect.left
      const sy = sr.top - cRect.top

      const m = inkCtx.measureText(text)
      const measuredAscent = m.actualBoundingBoxAscent || capHeight
      const measuredDescent = m.actualBoundingBoxDescent || 0
      const textH = measuredAscent + measuredDescent
      // Center glyph ink vertically within the line box (matches CSS line-height: 0.84)
      const baselineY = sy + (sr.height - textH) / 2 + measuredAscent
      const naturalW = m.width || sr.width
      const scaleX = naturalW > 0 ? sr.width / naturalW : 1

      // Draw glyph shapes respecting tracked width
      inkCtx.save()
      inkCtx.translate(sx, baselineY)
      inkCtx.scale(scaleX, 1)
      inkCtx.fillText(text, 0, 0)
      inkCtx.restore()
    }
    inkCtx.restore()

    try {
      inkData = inkCtx.getImageData(0, 0, inkW, inkH).data
    } catch {
      inkData = null
    }
  }

  function isPointOccludedByRoof(clientX: number, clientY: number): boolean {
    if (!maskData || maskW === 0 || maskH === 0) return false
    const wRect = getWorldRect()
    if (wRect.width <= 0 || wRect.height <= 0) return false
    const nx = (clientX - wRect.left) / wRect.width
    const ny = (clientY - wRect.top) / wRect.height
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return false
    const mx = Math.min(maskW - 1, Math.max(0, Math.floor(nx * maskW)))
    const my = Math.min(maskH - 1, Math.max(0, Math.floor(ny * maskH)))
    const idx = (my * maskW + mx) * 4
    // Grayscale alpha mask: R channel >= 128 means solid building/tree in front
    return maskData[idx] >= 128
  }

  function isPointOnInk(localX: number, localY: number): boolean {
    if (!inkData) return false
    const px = Math.floor(localX * dpr)
    const py = Math.floor(localY * dpr)
    if (px < 0 || py < 0 || px >= inkW || py >= inkH) return false
    const alpha = inkData[(py * inkW + px) * 4 + 3]
    return alpha >= 96
  }

  function spawnPinprick(x: number, y: number, now: number, jitter = 18) {
    pinpricks.push({
      x: x + (Math.random() - 0.5) * jitter * 2,
      y: y + (Math.random() - 0.5) * jitter * 1.4,
      born: now,
      life: 440 + Math.random() * 110,
      size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 0.25,
    })
    qa.starsSpawned++
  }

  function drawFourPointStar(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    alpha: number,
    rot: number,
  ) {
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.globalAlpha = alpha
    c.fillStyle = '#fff5f7'
    c.beginPath()
    const inner = size * 0.16
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size : inner
      const a = (i * Math.PI) / 4
      if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.closePath()
    c.fill()
    c.restore()
  }

  function frame(now: number) {
    if (destroyed || !ctx) {
      rafId = 0
      qa.rafActive = false
      return
    }
    const dt = lastFrameAt ? Math.min(48, now - lastFrameAt) : 16
    lastFrameAt = now

    // Exponential lag ~110ms (between 80 and 140ms)
    const follow = 1 - Math.exp(-dt / 110)
    lagX += (targetX - lagX) * follow
    lagY += (targetY - lagY) * follow

    const idleMs = now - lastMoveAt
    const targetAlpha = insideInk ? (idleMs > 120 ? 0.52 : 0.96) : 0
    const fadeTau = insideInk ? 90 : 180
    glowAlpha += (targetAlpha - glowAlpha) * (1 - Math.exp(-dt / fadeTau))

    // Prune dead pinpricks & star
    pinpricks = pinpricks.filter((p) => now - p.born < p.life)
    if (star && now - star.born >= star.life) star = null

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, inkW, inkH)

    if (glowAlpha < 0.015 && pinpricks.length === 0 && !star && !insideInk) {
      rafId = 0
      qa.rafActive = false
      return
    }

    ctx.save()
    ctx.scale(dpr, dpr)

    // 1. Silky ruby highlight stretched along sweep velocity (far side stays dark)
    if (glowAlpha > 0.01) {
      const speed = Math.hypot(velX, velY)
      const stretch = 1 + Math.min(0.65, speed * 0.25)
      const angle = speed > 0.08 ? Math.atan2(velY, velX) : 0
      const radius = Math.max(46, capHeight * 0.92)

      ctx.save()
      ctx.translate(lagX, lagY)
      ctx.rotate(angle)
      ctx.scale(stretch, 0.88)
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
      grad.addColorStop(0, `rgba(255, 83, 103, ${0.88 * glowAlpha})`)
      grad.addColorStop(0.38, `rgba(196, 36, 62, ${0.58 * glowAlpha})`)
      grad.addColorStop(0.72, `rgba(166, 25, 46, ${0.2 * glowAlpha})`)
      grad.addColorStop(1, 'rgba(166, 25, 46, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 2. Tiny 4-point pinpricks
    for (const p of pinpricks) {
      const t = (now - p.born) / p.life
      const env = Math.sin(t * Math.PI)
      drawFourPointStar(ctx, p.x, p.y, p.size * (0.65 + 0.45 * env), env * 0.95, p.rot)
    }

    // 3. Deliberate fast-sweep shooting star with tapering tail
    if (star) {
      const t = (now - star.born) / star.life
      const sx = star.x + star.vx * (now - star.born)
      const sy = star.y + star.vy * (now - star.born)
      const tailLen = 62 * (1 - t * 0.35)
      const mag = Math.hypot(star.vx, star.vy) || 1
      const tx = sx - (star.vx / mag) * tailLen
      const ty = sy - (star.vy / mag) * tailLen
      const env = Math.sin(t * Math.PI)
      const g = ctx.createLinearGradient(sx, sy, tx, ty)
      g.addColorStop(0, `rgba(255, 255, 255, ${0.95 * env})`)
      g.addColorStop(0.35, `rgba(255, 83, 103, ${0.75 * env})`)
      g.addColorStop(1, 'rgba(166, 25, 46, 0)')
      ctx.save()
      ctx.strokeStyle = g
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(tx, ty)
      ctx.stroke()
      drawFourPointStar(ctx, sx, sy, 5.5 * env, 0.95 * env, 0)
      ctx.restore()
    }

    ctx.restore()

    // Clip STRICTLY to glyph ink shapes! (And the real campus cutout occludes the whole canvas!)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(inkCanvas, 0, 0)
    ctx.globalCompositeOperation = 'source-over'

    // Decay velocity slowly
    velX *= 0.88
    velY *= 0.88

    rafId = requestAnimationFrame(frame)
    qa.rafActive = true
  }

  function startLoop() {
    if (rafId || destroyed) return
    lastFrameAt = 0
    rafId = requestAnimationFrame(frame)
    qa.rafActive = true
  }

  function onPointerMove(e: PointerEvent) {
    if (!armed || destroyed) return
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
      clearImmediate()
      return
    }
    if (performance.now() - lastScrollAt < 150) {
      lastClientX = e.clientX
      lastClientY = e.clientY
      return
    }
    // Critical: reject synthetic mousemove over a stationary pointer after scroll!
    if (lastClientX === e.clientX && lastClientY === e.clientY) {
      return
    }
    lastClientX = e.clientX
    lastClientY = e.clientY

    const cRect = container.getBoundingClientRect()
    const lx = e.clientX - cRect.left
    const ly = e.clientY - cRect.top

    if (isPointOccludedByRoof(e.clientX, e.clientY)) {
      qa.maskBlocked++
      if (insideInk) {
        insideInk = false
        startLoop()
      }
      return
    }

    const onInk = isPointOnInk(lx, ly)
    const now = performance.now()

    if (!onInk) {
      if (insideInk) {
        insideInk = false
        startLoop()
      }
      return
    }

    qa.inkPixelsHit++

    if (!insideInk) {
      insideInk = true
      qa.glowActivations++
      lagX = lx
      lagY = ly
      lastSampleX = lx
      lastSampleY = ly
      lastSampleAt = now
      const count = 1 + Math.floor(Math.random() * 2)
      for (let i = 0; i < count; i++) spawnPinprick(lx, ly, now, 16)
      lastPrickAt = now
    } else {
      const dt = Math.max(8, now - lastSampleAt)
      const instVx = (lx - lastSampleX) / dt
      const instVy = (ly - lastSampleY) / dt
      velX = velX * 0.55 + instVx * 0.45
      velY = velY * 0.55 + instVy * 0.45
      const speed = Math.hypot(velX, velY)
      lastSampleX = lx
      lastSampleY = ly
      lastSampleAt = now

      if (now - lastPrickAt > 400) {
        spawnPinprick(lx, ly, now, 22)
        lastPrickAt = now
      }

      if (speed > 1.8 && dt <= 80 && now - lastStarAt > 2500 && !star) {
        const norm = Math.hypot(velX, velY) || 1
        star = {
          x: lx - (velX / norm) * 20,
          y: ly - (velY / norm) * 20,
          vx: (velX / norm) * 0.28,
          vy: (velY / norm) * 0.14,
          born: now,
          life: 500,
        }
        lastStarAt = now
        qa.starsSpawned++
      }
    }

    targetX = lx
    targetY = ly
    lastMoveAt = now
    startLoop()
  }

  function onScroll() {
    lastScrollAt = performance.now()
    clearImmediate()
  }

  function onBlurOrHide() {
    clearImmediate()
  }

  function onTouchStart() {
    clearImmediate()
  }

  function onDocLeave() {
    if (insideInk) {
      insideInk = false
      startLoop()
    } else {
      clearImmediate()
    }
  }

  function syncArmed() {
    const shouldArm = !destroyed && finePointerMq.matches && getMotionEnabled() && isInHoldWindow()
    if (shouldArm === armed) return
    armed = shouldArm
    qa.armed = armed
    if (armed) {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
    } else {
      window.removeEventListener('pointermove', onPointerMove)
      clearImmediate()
    }
  }

  const unsubProgress = subscribeSceneProgress(() => syncArmed())
  const unsubMotion = subscribeMotion(() => {
    clearImmediate()
    syncArmed()
  })

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('blur', onBlurOrHide)
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  document.addEventListener('visibilitychange', onBlurOrHide)
  document.documentElement.addEventListener('mouseleave', onDocLeave)
  finePointerMq.addEventListener?.('change', syncArmed)

  rebuildGeometry()
  syncArmed()

  return {
    rebuildGeometry,
    destroy() {
      destroyed = true
      clearImmediate()
      unsubProgress()
      unsubMotion()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('blur', onBlurOrHide)
      window.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('visibilitychange', onBlurOrHide)
      document.documentElement.removeEventListener('mouseleave', onDocLeave)
      finePointerMq.removeEventListener?.('change', syncArmed)
      if (isQa && window.__nnrgQA === qa) delete window.__nnrgQA
    },
  }
}
