import { isInHoldWindow, subscribeSceneProgress } from './sceneStore'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

interface StarParticle {
  x: number
  y: number
  vx: number
  vy: number
  born: number
  life: number
  size: number
  rot: number
  vRot: number
  twinklePhase: number
  color: string
  doubleCross: boolean
}

interface DustParticle {
  x: number
  y: number
  vx: number
  vy: number
  born: number
  life: number
  radius: number
  color: string
}

interface ShootingStar {
  x: number
  y: number
  vx: number
  vy: number
  born: number
  life: number
  tail: number
}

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

const STAR_COLORS = ['#FFFFFF', '#FFE6A3', '#FFD6E0', '#FF7A8C']
const DUST_COLORS = ['#FFFFFF', '#FF99AC', '#FF5367', '#FFE3E8']
const MAX_STARS = 56
const MAX_DUST = 75
const MAX_SHOOTING = 3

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

  const finePointerMq = window.matchMedia('(hover: hover) and (pointer: fine)')

  // Offscreen glyph ink mask — ALL glow, stars, stardust, and shooting stars clip STRICTLY inside this mask
  const inkCanvas = document.createElement('canvas')
  const inkCtx = inkCanvas.getContext('2d', { willReadFrequently: true })

  let inkData: Uint8ClampedArray | null = null
  let inkW = 0
  let inkH = 0
  let dpr = 1
  let capHeight = 64

  // Quarter-scale campus alpha mask (occludes hover particles behind real roof)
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
  let lastSparkAt = 0
  let lastStarAt = -Infinity
  let stars: StarParticle[] = []
  let dust: DustParticle[] = []
  let shootings: ShootingStar[] = []

  function clearImmediate() {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    qa.rafActive = false
    insideInk = false
    glowAlpha = 0
    stars = []
    dust = []
    shootings = []
    velX = 0
    velY = 0
    if (ctx) ctx.clearRect(0, 0, visualCanvas.width, visualCanvas.height)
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
    inkCtx.font = `400 ${fontSize}px ${fontFamily}`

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
      const baselineY = sy + (sr.height - textH) / 2 + measuredAscent
      const naturalW = m.width || sr.width
      const scaleX = naturalW > 0 ? sr.width / naturalW : 1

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
    qa.inkReady = Boolean(inkData)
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
    return maskData[(my * maskW + mx) * 4] >= 128
  }

  function isPointOnInk(localX: number, localY: number): boolean {
    if (!inkData) return false
    const px = Math.floor(localX * dpr)
    const py = Math.floor(localY * dpr)
    if (px < 0 || py < 0 || px >= inkW || py >= inkH) return false
    return inkData[(py * inkW + px) * 4 + 3] >= 96
  }

  function pickInkPoint(x: number, y: number, jitterX: number, jitterY: number): [number, number] {
    for (let attempt = 0; attempt < 12; attempt++) {
      const cx = x + (Math.random() - 0.5) * jitterX * 2
      const cy = y + (Math.random() - 0.5) * jitterY * 2
      if (isPointOnInk(cx, cy)) return [cx, cy]
    }
    return [x, y]
  }

  function spawnStar(x: number, y: number, now: number, jitterX = 48, jitterY = 30) {
    const [sx, sy] = pickInkPoint(x, y, jitterX, jitterY)
    const angle = Math.random() * Math.PI * 2
    const drift = 0.015 + Math.random() * 0.04
    const size = 5.5 + Math.random() * 9.5
    stars.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * drift + velX * 0.05,
      vy: -0.02 - Math.random() * 0.045 + velY * 0.03,
      born: now,
      life: 520 + Math.random() * 400,
      size,
      rot: (Math.random() - 0.5) * 0.6,
      vRot: (Math.random() - 0.5) * 0.0022,
      twinklePhase: Math.random() * Math.PI * 2,
      color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
      doubleCross: size >= 11,
    })
    if (stars.length > MAX_STARS) stars.splice(0, stars.length - MAX_STARS)
    qa.starsSpawned++
  }

  function spawnDust(x: number, y: number, now: number, jitterX = 44, jitterY = 26) {
    const [dx, dy] = pickInkPoint(x, y, jitterX, jitterY)
    dust.push({
      x: dx,
      y: dy,
      vx: (Math.random() - 0.5) * 0.035 + velX * 0.07,
      vy: -0.015 - Math.random() * 0.04,
      born: now,
      life: 380 + Math.random() * 300,
      radius: 1.5 + Math.random() * 1.9,
      color: DUST_COLORS[Math.floor(Math.random() * DUST_COLORS.length)],
    })
    if (dust.length > MAX_DUST) dust.splice(0, dust.length - MAX_DUST)
  }

  function hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '')
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }

  function drawFourPointStar(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    alpha: number,
    rot: number,
    color: string,
    doubleCross: boolean,
  ) {
    if (size <= 0.3 || alpha <= 0.005) return
    const a = Math.min(1, Math.max(0, alpha))

    c.save()
    c.translate(x, y)

    // Soft glowing ruby/rose aura halo (clipped inside letters)
    const haloR = Math.max(1, size * 2.0)
    const halo = c.createRadialGradient(0, 0, 0, 0, 0, haloR)
    halo.addColorStop(0, hexToRgba(color, Math.min(1, 0.85 * a)))
    halo.addColorStop(0.4, `rgba(255, 83, 103, ${0.46 * a})`)
    halo.addColorStop(1, 'rgba(166, 25, 46, 0)')
    c.fillStyle = halo
    c.beginPath()
    c.arc(0, 0, haloR, 0, Math.PI * 2)
    c.fill()

    // Crisp 4-point diamond starburst
    c.rotate(rot)
    c.globalAlpha = a
    c.fillStyle = color
    c.beginPath()
    const inner = size * 0.14
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size : inner
      const ang = (i * Math.PI) / 4
      if (i === 0) c.moveTo(Math.cos(ang) * r, Math.sin(ang) * r)
      else c.lineTo(Math.cos(ang) * r, Math.sin(ang) * r)
    }
    c.closePath()
    c.fill()

    if (doubleCross) {
      c.rotate(Math.PI / 4)
      c.globalAlpha = a * 0.72
      c.fillStyle = '#FFFFFF'
      c.beginPath()
      const s2 = size * 0.56
      const i2 = s2 * 0.12
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? s2 : i2
        const ang = (i * Math.PI) / 4
        if (i === 0) c.moveTo(Math.cos(ang) * r, Math.sin(ang) * r)
        else c.lineTo(Math.cos(ang) * r, Math.sin(ang) * r)
      }
      c.closePath()
      c.fill()
    }

    // Bright white center core
    c.globalAlpha = a
    c.fillStyle = '#FFFFFF'
    c.beginPath()
    c.arc(0, 0, Math.max(1.3, size * 0.15), 0, Math.PI * 2)
    c.fill()
    c.restore()
  }

  function frame() {
    if (destroyed || !ctx) {
      rafId = 0
      qa.rafActive = false
      return
    }
    const now = performance.now()
    const dt = lastFrameAt ? Math.max(0, Math.min(48, now - lastFrameAt)) : 16
    lastFrameAt = now

    const follow = 1 - Math.exp(-dt / 95)
    lagX += (targetX - lagX) * follow
    lagY += (targetY - lagY) * follow

    const idleMs = now - lastMoveAt
    const targetAlpha = insideInk ? (idleMs > 180 ? 0.68 : 1.0) : 0
    const fadeTau = insideInk ? 85 : 220
    glowAlpha += (targetAlpha - glowAlpha) * (1 - Math.exp(-dt / fadeTau))

    const damp = Math.pow(0.96, dt / 16)
    stars = stars.filter((p) => {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= damp
      p.vy *= damp
      p.rot += p.vRot * dt
      return now - p.born < p.life
    })
    dust = dust.filter((d) => {
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.vx *= damp
      d.vy *= damp
      return now - d.born < d.life
    })
    shootings = shootings.filter((s) => now - s.born < s.life)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, inkW, inkH)

    if (
      glowAlpha < 0.015 &&
      stars.length === 0 &&
      dust.length === 0 &&
      shootings.length === 0 &&
      !insideInk
    ) {
      rafId = 0
      qa.rafActive = false
      return
    }

    ctx.save()
    try {
      ctx.scale(dpr, dpr)

      // 1. Wide warm rose reflection aura across neighboring glyphs + vivid ruby-rose core
      if (glowAlpha > 0.01) {
        const speed = Math.hypot(velX, velY)
        const stretch = 1 + Math.min(0.6, speed * 0.28)
        const angle = speed > 0.08 ? Math.atan2(velY, velX) : 0
        const radius = Math.max(92, capHeight * 1.5)

        const wideR = radius * 1.85
        const aura = ctx.createRadialGradient(lagX, lagY, 0, lagX, lagY, wideR)
        aura.addColorStop(0, `rgba(255, 140, 165, ${0.42 * glowAlpha})`)
        aura.addColorStop(0.5, `rgba(166, 25, 46, ${0.28 * glowAlpha})`)
        aura.addColorStop(1, 'rgba(166, 25, 46, 0)')
        ctx.fillStyle = aura
        ctx.beginPath()
        ctx.arc(lagX, lagY, wideR, 0, Math.PI * 2)
        ctx.fill()

        ctx.save()
        ctx.translate(lagX, lagY)
        ctx.rotate(angle)
        ctx.scale(stretch, 0.92)
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
        grad.addColorStop(0, `rgba(255, 224, 232, ${0.72 * glowAlpha})`)
        grad.addColorStop(0.28, `rgba(255, 118, 140, ${0.76 * glowAlpha})`)
        grad.addColorStop(0.58, `rgba(255, 83, 103, ${0.62 * glowAlpha})`)
        grad.addColorStop(0.82, `rgba(166, 25, 46, ${0.34 * glowAlpha})`)
        grad.addColorStop(1, 'rgba(166, 25, 46, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      // 2. Additive twinkling stars, stardust sparks & shooting star comet trails
      ctx.globalCompositeOperation = 'lighter'

      for (const d of dust) {
        const t = Math.max(0, Math.min(1, (now - d.born) / d.life))
        const env = Math.max(0, Math.sin(t * Math.PI))
        if (env <= 0.002) continue
        ctx.save()
        ctx.globalAlpha = env * 0.95
        ctx.fillStyle = d.color
        ctx.beginPath()
        ctx.arc(d.x, d.y, Math.max(0.5, d.radius * (0.72 + 0.35 * env)), 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      for (const p of stars) {
        const t = Math.max(0, Math.min(1, (now - p.born) / p.life))
        const env = Math.max(0, Math.sin(t * Math.PI))
        if (env <= 0.002) continue
        const twinkle = 0.58 + 0.42 * Math.sin(now * 0.024 + p.twinklePhase)
        drawFourPointStar(
          ctx,
          p.x,
          p.y,
          Math.max(0.5, p.size * (0.68 + 0.48 * env)),
          Math.min(1, env * twinkle * 1.15),
          p.rot,
          p.color,
          p.doubleCross,
        )
      }

      for (const s of shootings) {
        const age = Math.max(0, now - s.born)
        const t = Math.max(0, Math.min(1, age / s.life))
        const env = Math.max(0, Math.sin(t * Math.PI))
        if (env <= 0.002) continue
        const sx = s.x + s.vx * age
        const sy = s.y + s.vy * age
        const tailLen = s.tail * (1 - t * 0.3)
        const mag = Math.hypot(s.vx, s.vy) || 1
        const tx = sx - (s.vx / mag) * tailLen
        const ty = sy - (s.vy / mag) * tailLen

        const g = ctx.createLinearGradient(sx, sy, tx, ty)
        g.addColorStop(0, `rgba(255, 255, 255, ${1.0 * env})`)
        g.addColorStop(0.28, `rgba(255, 153, 172, ${0.9 * env})`)
        g.addColorStop(0.65, `rgba(255, 83, 103, ${0.6 * env})`)
        g.addColorStop(1, 'rgba(166, 25, 46, 0)')

        ctx.save()
        ctx.strokeStyle = g
        ctx.lineWidth = 3.6
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(tx, ty)
        ctx.stroke()
        drawFourPointStar(ctx, sx, sy, Math.max(0.5, 9.5 * env), 1.0 * env, 0, '#FFFFFF', true)
        ctx.restore()
      }
    } finally {
      // CRITICAL: Clip ALL glow, stars, stardust & shooting stars STRICTLY INSIDE the bold letters!
      ctx.restore()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(inkCanvas, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
    }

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
    // Reject synthetic mousemove over a stationary pointer after scroll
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

    // Strict ink hit on entry; smooth 14px horizontal gap bridging once active
    const onInk = insideInk
      ? isPointOnInk(lx, ly) || isPointOnInk(lx - 14, ly) || isPointOnInk(lx + 14, ly)
      : isPointOnInk(lx, ly)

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
      for (let i = 0; i < 12; i++) spawnStar(lx, ly, now, 88, 42)
      for (let i = 0; i < 16; i++) spawnDust(lx, ly, now, 82, 38)
      lastSparkAt = now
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

      if (now - lastSparkAt >= 45) {
        for (let i = 0; i < 3; i++) spawnStar(lx, ly, now, 92, 42)
        for (let i = 0; i < 4; i++) spawnDust(lx, ly, now, 84, 38)
        lastSparkAt = now
      }

      if (speed > 0.35 && dt <= 90 && now - lastStarAt > 360 && shootings.length < MAX_SHOOTING) {
        const norm = Math.hypot(velX, velY) || 1
        shootings.push({
          x: lx - (velX / norm) * 26,
          y: ly - (velY / norm) * 26,
          vx: (velX / norm) * 0.36,
          vy: (velY / norm) * 0.16 - 0.04,
          born: now,
          life: 520,
          tail: 92,
        })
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
  document.fonts?.ready
    .then(() => {
      if (!destroyed) rebuildGeometry()
    })
    .catch(() => {})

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
