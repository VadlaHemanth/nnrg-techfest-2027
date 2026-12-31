interface QACounters {
  glowActivations: number
  starsSpawned: number
  ambientStarsSpawned: number
  ambientActive: boolean
  hoverActive: boolean
  proximityActive: boolean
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

interface PinpointStar {
  x: number
  y: number
  vx: number
  vy: number
  tail: number
  core: number
  width: number
  birth: number
  life: number
  fromHover: boolean
  flare: boolean
}

export interface TitleGlowOptions {
  container: HTMLElement
  visualCanvas: HTMLCanvasElement
  getWorldEl: () => HTMLElement | null
  getMaskUrl: () => string
}

export interface TitleGlowController {
  setRevealed: (value: boolean) => void
  markDirty: () => void
  destroy: () => void
}

export function createTitleGlow({
  container,
  visualCanvas,
  getWorldEl,
  getMaskUrl,
}: TitleGlowOptions): TitleGlowController {
  const ctx = visualCanvas.getContext('2d')

  const isQa =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('qa') === '1'
  const qa: QACounters = {
    glowActivations: 0,
    starsSpawned: 0,
    ambientStarsSpawned: 0,
    ambientActive: false,
    hoverActive: false,
    proximityActive: false,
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
  sky.crossOrigin = 'anonymous'
  sky.decoding = 'async'
  let skyUrl = ''

  let revealed = false
  let inView = false
  let destroyed = false
  let geometryDirty = true
  let warmTimer = 0
  let pixels: Uint8ClampedArray | undefined
  let inkPoints: Array<[number, number]> = []
  let cssW = 0
  let cssH = 0
  let dpr = 1
  let frame = 0
  let lastMove = -Infinity
  let lastFrame = 0
  let lastPaint = 0
  let nextAmbientSpawn = 0
  let lastHoverSpawn = -Infinity
  let hoverRunning = false
  let onInkNow = false
  let proximity = 0
  let smoothStrength = 0
  let x = 0
  let y = 0
  let aimX = 0
  let aimY = 0
  let lastClientX = -1
  let lastClientY = -1
  let stars: PinpointStar[] = []

  function ensureSkyMask() {
    const url = getMaskUrl()
    if (!url || url === skyUrl) return
    skyUrl = url
    sky.onload = () => {
      if (destroyed) return
      geometryDirty = true
      if (qa.armed) rebuildGeometry()
      else if (!document.documentElement.hasAttribute('data-campus-loading')) scheduleWarmGeometry()
    }
    sky.src = url
  }

  function clearHover() {
    hoverRunning = false
    onInkNow = false
    proximity = 0
    qa.hoverActive = false
    qa.proximityActive = false
  }

  function stopLoop() {
    cancelAnimationFrame(frame)
    frame = 0
    qa.rafActive = false
    qa.ambientActive = false
    clearHover()
    smoothStrength = 0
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
      pixels[(u + v * ink.width) * 4 + 3] > 200
    )
  }

  // Distance from pointer (px, py) to the nearest painted letter pixel (capped at maxDist).
  function proximityToInk(px: number, py: number, maxDist: number): number {
    if (painted(px, py)) return 1
    if (px < -maxDist || px > cssW + maxDist || py < -maxDist || py > cssH + maxDist) return 0
    let bestSq = maxDist * maxDist
    for (let i = 0; i < inkPoints.length; i++) {
      const dx = inkPoints[i][0] - px
      const dy = inkPoints[i][1] - py
      const d2 = dx * dx + dy * dy
      if (d2 < bestSq) bestSq = d2
    }
    if (bestSq >= maxDist * maxDist) return 0
    const t = 1 - Math.sqrt(bestSq) / maxDist
    return t * t * (3 - 2 * t)
  }

  // Build ink in local type coordinates (invariant across World 1 zoom), then
  // intersect with the sky-only roofline mask so stars and glints stay strictly
  // inside visible letter ink above the building roofline.
  function rebuildGeometry() {
    if (destroyed || !ctx || !mask) return
    ensureSkyMask()
    stopLoop()
    qa.inkReady = false
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    geometryDirty = false
    cssW = container.offsetWidth
    cssH = container.offsetHeight
    const sx = cssW / rect.width
    const sy = cssH / rect.height
    dpr = fine.matches ? Math.min(1.5, devicePixelRatio || 1) : 1
    ink.width = visualCanvas.width = Math.ceil(cssW * dpr)
    ink.height = visualCanvas.height = Math.ceil(cssH * dpr)
    mask.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    mask.clearRect(0, 0, cssW, cssH)

    for (const line of container.querySelectorAll<HTMLElement>('[data-title-line]')) {
      const box = line.getBoundingClientRect()
      const baseline = line.lastElementChild!.getBoundingClientRect().top
      const style = getComputedStyle(line)
      mask.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      mask.letterSpacing = style.letterSpacing
      mask.fillStyle = '#000'
      mask.fillText(line.textContent.trim(), (box.left - rect.left) * sx, (baseline - rect.top) * sy)
    }

    // Intersect letter ink with the sky mask in the risen parent frame's world
    // coordinates so warm geometry at p=0 (while titleMove is tucked below the
    // roof) still computes the exact risen sky-clipped ink points. CSS
    // .hero-sky-clip masks the canvas at every intermediate rise frame.
    const world = getWorldEl()
    const restFrame = container.parentElement ?? container
    if (world && sky.naturalWidth > 0) {
      const worldRect = world.getBoundingClientRect()
      const frameRect = restFrame.getBoundingClientRect()
      if (worldRect.width > 0 && worldRect.height > 0 && frameRect.width > 0 && frameRect.height > 0) {
        const fsx = cssW / frameRect.width
        const fsy = cssH / frameRect.height
        mask.save()
        mask.globalCompositeOperation = 'destination-in'
        mask.drawImage(
          sky,
          (worldRect.left - frameRect.left) * fsx,
          (worldRect.top - frameRect.top) * fsy,
          worldRect.width * fsx,
          worldRect.height * fsy,
        )
        mask.restore()
      }
    }

    pixels = mask.getImageData(0, 0, ink.width, ink.height).data

    inkPoints = []
    const stepX = Math.max(4, Math.floor(cssW / 56))
    const stepY = Math.max(4, Math.floor(cssH / 28))
    for (let py = 3; py < cssH - 3; py += stepY) {
      for (let px = 3; px < cssW - 3; px += stepX) {
        if (painted(px, py)) inkPoints.push([px, py])
      }
    }

    qa.inkReady = inkPoints.length > 0
    if (qa.armed && qa.inkReady && !document.hidden) {
      lastFrame = performance.now()
      lastPaint = 0
      nextAmbientSpawn = lastFrame + 160
      startLoop()
    }
  }

  function spawnPinpointStar(now: number, sx: number, sy: number, fromHover: boolean) {
    const dir = Math.random() < 0.72 ? 1 : -1
    const angle = (Math.PI / 180) * (fromHover ? 54 + Math.random() * 24 : 56 + Math.random() * 24)
    const speed = (fromHover ? 90 : 62) + Math.random() * (fromHover ? 58 : 54)
    stars.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * speed * dir,
      vy: Math.sin(angle) * speed,
      tail: (fromHover ? 32 : 22) + Math.random() * (fromHover ? 24 : 26),
      core: (fromHover ? 2.15 : 1.2) + Math.random() * (fromHover ? 1.15 : 1.05),
      width: fromHover ? 2.25 + Math.random() * 0.75 : 1.15 + Math.random() * 0.65,
      birth: now,
      life: (fromHover ? 380 : 440) + Math.random() * (fromHover ? 220 : 280),
      fromHover,
      flare: fromHover || Math.random() < 0.42,
    })
    if (stars.length > 32) stars.shift()
    if (fromHover) qa.starsSpawned++
    else qa.ambientStarsSpawned++
  }

  function draw(now: number) {
    if (destroyed || !ctx || !qa.armed || !qa.inkReady || document.hidden) {
      stopLoop()
      return
    }
    const interactive = hoverRunning || smoothStrength > 0.015
    const ambientStep = fine.matches ? 32 : 48
    if (!interactive && lastPaint && now - lastPaint < ambientStep) {
      frame = requestAnimationFrame(draw)
      return
    }
    lastPaint = now
    const dt = Math.min(48, Math.max(8, now - lastFrame)) / 1000
    lastFrame = now

    // Periodically spawn ambient pinpoint shooting stars inside visible letter ink at varied positions
    if (now >= nextAmbientSpawn && inkPoints.length > 0) {
      const [sx, sy] = inkPoints[Math.floor(Math.random() * inkPoints.length)]
      spawnPinpointStar(now, sx, sy, false)
      nextAmbientSpawn = now + 150 + Math.random() * 190
    }

    ctx.clearRect(0, 0, cssW, cssH)

    // 1. Living crimson shimmer gliding across letter ink (subtle ambient/touch fallback)
    const logoRed = document.documentElement.dataset.palette === 'logo-red'
    ctx.save()
    const phase = ((now % 5400) / 5400) * 2 - 0.5
    const gx0 = cssW * (phase - 0.45)
    const gx1 = cssW * (phase + 0.55)
    const sheen = ctx.createLinearGradient(gx0, 0, gx1, cssH * 0.85)
    if (logoRed) {
      sheen.addColorStop(0, 'rgba(92, 5, 4, 0)')
      sheen.addColorStop(0.28, 'rgba(185, 2, 0, 0.34)')
      sheen.addColorStop(0.48, 'rgba(255, 77, 71, 0.56)')
      sheen.addColorStop(0.56, 'rgba(255, 198, 192, 0.48)')
      sheen.addColorStop(0.74, 'rgba(222, 3, 1, 0.32)')
      sheen.addColorStop(1, 'rgba(92, 5, 4, 0)')
    } else {
      sheen.addColorStop(0, 'rgba(69, 13, 32, 0)')
      sheen.addColorStop(0.28, 'rgba(153, 20, 47, 0.34)')
      sheen.addColorStop(0.48, 'rgba(255, 83, 103, 0.54)')
      sheen.addColorStop(0.56, 'rgba(255, 178, 192, 0.48)')
      sheen.addColorStop(0.74, 'rgba(166, 25, 46, 0.30)')
      sheen.addColorStop(1, 'rgba(69, 13, 32, 0)')
    }
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, cssW, cssH)

    const drift = 0.5 + 0.42 * Math.sin(now * 0.00075)
    const orb = ctx.createRadialGradient(
      cssW * drift,
      cssH * 0.48,
      0,
      cssW * drift,
      cssH * 0.48,
      Math.max(cssW * 0.34, 140),
    )
    if (logoRed) {
      orb.addColorStop(0, 'rgba(255, 86, 78, 0.30)')
      orb.addColorStop(0.5, 'rgba(222, 3, 1, 0.16)')
      orb.addColorStop(1, 'rgba(92, 5, 4, 0)')
    } else {
      orb.addColorStop(0, 'rgba(255, 107, 129, 0.30)')
      orb.addColorStop(0.5, 'rgba(181, 20, 56, 0.16)')
      orb.addColorStop(1, 'rgba(69, 13, 32, 0)')
    }
    ctx.fillStyle = orb
    ctx.fillRect(0, 0, cssW, cssH)

    // 2. Strong cursor glow on letters + gradual proximity glow near letters with smooth fade on leave
    const hoverAge = now - lastMove
    const idleFade = hoverAge < 160 ? 1 : Math.max(0, 1 - (hoverAge - 160) / 520)
    const targetStrength = hoverRunning ? proximity * idleFade : 0
    const rate = targetStrength > smoothStrength ? 70 : 190
    smoothStrength += (targetStrength - smoothStrength) * (1 - Math.exp(-(dt * 1000) / rate))
    if (hoverRunning && idleFade <= 0.001) clearHover()

    if (smoothStrength > 0.01) {
      const follow = 1 - Math.exp(-(dt * 1000) / 72)
      x += (aimX - x) * follow
      y += (aimY - y) * follow

      // Wide gradual proximity aura illuminating nearby letter edges with soft falloff
      const auraR = Math.max(155, cssH * 0.95)
      ctx.save()
      ctx.globalAlpha = Math.min(1, smoothStrength * 0.95)
      const aura = ctx.createRadialGradient(x, y, 0, x, y, auraR)
      aura.addColorStop(0, 'rgba(255, 224, 232, 0.88)')
      aura.addColorStop(0.28, 'rgba(255, 92, 124, 0.72)')
      aura.addColorStop(0.62, 'rgba(213, 18, 56, 0.34)')
      aura.addColorStop(1, 'rgba(166, 25, 46, 0)')
      ctx.fillStyle = aura
      ctx.fillRect(x - auraR, y - auraR, auraR * 2, auraR * 2)

      // Extra hot luminous specular core directly under cursor when on/very near letter ink
      if (smoothStrength > 0.35) {
        const coreR = Math.max(76, cssH * 0.46)
        ctx.globalAlpha = Math.min(1, (smoothStrength - 0.25) * 1.35)
        const hot = ctx.createRadialGradient(x, y, 0, x, y, coreR)
        hot.addColorStop(0, 'rgba(255, 252, 254, 0.96)')
        hot.addColorStop(0.32, 'rgba(255, 168, 186, 0.82)')
        hot.addColorStop(0.7, 'rgba(247, 24, 68, 0.32)')
        hot.addColorStop(1, 'rgba(213, 11, 48, 0)')
        ctx.fillStyle = hot
        ctx.fillRect(x - coreR, y - coreR, coreR * 2, coreR * 2)
      }
      ctx.restore()
    }

    // 3. Pinpoint ambient stars + thicker, brighter, stronger cursor glint streaks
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
      const ux = s.vx / speed
      const uy = s.vy / speed
      const tailLen = s.tail * (0.42 + 0.58 * env)
      const tx = hx - ux * tailLen
      const ty = hy - uy * tailLen
      const nx = -uy * (s.width * 0.65)
      const ny = ux * (s.width * 0.65)

      const streak = ctx.createLinearGradient(tx, ty, hx, hy)
      streak.addColorStop(0, 'rgba(255, 118, 140, 0)')
      streak.addColorStop(
        0.52,
        `rgba(255, ${s.fromHover ? '194, 208' : '168, 186'}, ${((s.fromHover ? 0.84 : 0.64) * env).toFixed(2)})`,
      )
      streak.addColorStop(1, `rgba(255, 253, 254, ${(Math.min(1, (s.fromHover ? 1.0 : 0.96) * env)).toFixed(2)})`)
      ctx.fillStyle = streak
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(hx + nx, hy + ny)
      ctx.lineTo(hx - nx, hy - ny)
      ctx.closePath()
      ctx.fill()

      // Luminous rose halo
      ctx.fillStyle = `rgba(255, ${s.fromHover ? '156, 178' : '130, 152'}, ${((s.fromHover ? 0.62 : 0.42) * env).toFixed(2)})`
      ctx.beginPath()
      ctx.arc(hx, hy, s.core * (s.fromHover ? 3.2 : 2.5), 0, Math.PI * 2)
      ctx.fill()

      // Crisp 4-point specular glint cross on cursor stars
      if (s.flare && env > 0.25) {
        const arm = s.core * 4.4 * env
        ctx.strokeStyle = `rgba(255, 252, 254, ${(0.9 * env).toFixed(2)})`
        ctx.lineWidth = 1.25
        ctx.beginPath()
        ctx.moveTo(hx - arm, hy)
        ctx.lineTo(hx + arm, hy)
        ctx.moveTo(hx, hy - arm * 0.8)
        ctx.lineTo(hx, hy + arm * 0.8)
        ctx.stroke()
      }

      // Bright white-hot pinpoint core
      ctx.fillStyle = `rgba(255, 253, 254, ${(0.99 * env).toFixed(2)})`
      ctx.beginPath()
      ctx.arc(hx, hy, s.core, 0, Math.PI * 2)
      ctx.fill()
    }
    stars.length = alive
    ctx.restore()

    // Strictly clip EVERYTHING (shimmer, proximity glow, cursor core, and glints) to visible letter ink above roofline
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
      !container.isConnected
    ) {
      clearHover()
      return
    }
    if (e.clientX === lastClientX && e.clientY === lastClientY) return
    lastClientX = e.clientX
    lastClientY = e.clientY
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = ((e.clientX - rect.left) * cssW) / rect.width
    const py = ((e.clientY - rect.top) * cssH) / rect.height
    const maxProx = Math.max(135, cssH * 0.72)
    const hit = painted(px, py)
    const prox = hit ? 1 : proximityToInk(px, py, maxProx)

    if (prox <= 0.01) {
      qa.maskBlocked++
      clearHover()
      return
    }

    if (!hoverRunning) {
      x = px
      y = py
      hoverRunning = true
    }
    aimX = px
    aimY = py
    lastMove = now
    proximity = prox
    qa.proximityActive = true

    if (hit) {
      qa.inkPixelsHit++
      if (!onInkNow) {
        onInkNow = true
        qa.hoverActive = true
        qa.glowActivations++
      }
      if (now - lastHoverSpawn > 60) {
        spawnPinpointStar(now, px, py, true)
        const ox = px + (Math.random() - 0.5) * 32
        const oy = py + (Math.random() - 0.5) * 20
        if (painted(ox, oy)) spawnPinpointStar(now + 24, ox, oy, true)
        lastHoverSpawn = now
      }
    } else {
      onInkNow = false
      qa.hoverActive = false
    }
    startLoop()
  }

  function scheduleWarmGeometry() {
    if (destroyed || !geometryDirty) return
    ensureSkyMask()
    window.clearTimeout(warmTimer)
    warmTimer = window.setTimeout(() => {
      if (!destroyed && geometryDirty && !document.hidden) rebuildGeometry()
    }, 240)
  }

  function syncArmed() {
    const next = revealed && inView && !document.hidden
    if (qa.armed === next) return
    qa.armed = next
    if (next) {
      ensureSkyMask()
      if (geometryDirty) rebuildGeometry()
      startLoop()
      window.addEventListener('pointermove', onMove)
    } else {
      stopLoop()
      window.removeEventListener('pointermove', onMove)
    }
  }

  const resize = new ResizeObserver(() => {
    geometryDirty = true
    if (qa.armed) rebuildGeometry()
    else if (!document.documentElement.hasAttribute('data-campus-loading')) scheduleWarmGeometry()
  })
  resize.observe(container)
  const onReady = () => scheduleWarmGeometry()
  window.addEventListener('campus:ready', onReady, { once: true })
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    syncArmed()
  })
  visibility.observe(container)
  window.addEventListener('blur', clearHover)
  window.addEventListener('touchstart', clearHover, { passive: true })
  document.addEventListener('visibilitychange', syncArmed)
  document.documentElement.addEventListener('mouseleave', clearHover)

  return {
    setRevealed(value: boolean) {
      if (value === revealed) return
      revealed = value
      syncArmed()
    },
    markDirty() {
      geometryDirty = true
      if (qa.armed) rebuildGeometry()
    },
    destroy() {
      destroyed = true
      window.clearTimeout(warmTimer)
      window.removeEventListener('campus:ready', onReady)
      stopLoop()
      resize.disconnect()
      visibility.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('blur', clearHover)
      window.removeEventListener('touchstart', clearHover)
      document.removeEventListener('visibilitychange', syncArmed)
      document.documentElement.removeEventListener('mouseleave', clearHover)
      if (window.__nnrgQA === qa) delete window.__nnrgQA
    },
  }
}
