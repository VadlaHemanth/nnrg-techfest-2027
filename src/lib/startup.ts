import { graphicsSettled } from './capabilities'
import { getFxMode, setFxDegraded } from './fx'
import { loadMotionDeck } from '@/components/sections/deal'
import { loadGlassDialog } from '@/components/ui/Dialog'
import { loadGlassTabs } from '@/components/ui/Tabs'
import { loadGlassSweep, runLoaderRevealSweep, warmPageSweep } from '@/lib/glassSweep'
import { getMotionEnabled, pauseForPerformance } from '@/state/motion'

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

function inView(element: Element) {
  const box = element.getBoundingClientRect()
  if (box.width <= 0 || box.height <= 0 || box.top >= innerHeight) return false
  const minBottom = element.closest('header') ? 0 : (document.querySelector('header')?.offsetHeight ?? 0)
  return box.bottom > minBottom
}

function controlsDrawn() {
  // Hosts are only marked ready by the kit's first successful draw callback.
  const header = document.querySelector('header')
  if (!header || Array.from(header.querySelectorAll('.lite-btn')).some(inView)) return false
  const hosts = Array.from(document.querySelectorAll('[data-glass-host]')).filter(inView)
  if (!hosts.length || hosts.some(host => !host.hasAttribute('data-glass-ready'))) return false
  for (const el of document.querySelectorAll('.campus-controls a, .tab-track, .event-search, .deck-pager')) {
    if (!inView(el) || el.closest('#root [inert]')) continue
    if (!el.matches('[data-glass-host]') && !el.querySelector('[data-glass-host]')) return false
  }
  const deck = document.querySelector('.event-deck')
  if (deck && inView(deck) && !deck.hasAttribute('data-deck-ready')) return false
  // The kit's desktop switch copies WebGL pixels to a 2D view (track center is at 1/3 height).
  const toggle = header.querySelector('[role=switch]')
  if (toggle && inView(toggle)) {
    const canvas = toggle.querySelector('canvas')
    if (!canvas || !canvas.width || !canvas.height) return false
    if (canvas.style.visibility !== 'hidden') {
      const ink = canvas.getContext('2d')?.getImageData(canvas.width >> 1, Math.round(canvas.height / 3), 1, 1)
      if (!ink?.data[3]) return false
    }
  }
  const actions = Array.from(document.querySelectorAll('.event-actions')).find(el => {
    const card = el.closest<HTMLElement>('[data-deck-card]')
    if (!card || !inView(el)) return false
    const box = el.getBoundingClientRect()
    return box.top >= 68 && box.bottom <= innerHeight
  })
  return !actions || !!document.querySelector('.event-actions [data-glass-ready]')
}

async function prepare(signal: AbortSignal) {
  const motion = getMotionEnabled()
  const full = getFxMode() === 'full'
  const home = document.getElementById('home')
  const fonts = document.fonts.ready
  // Import actual control modules in parallel with image decode so scrolling
  // into Events never hits lazy-import or white-box pop-in hitches.
  const deckMotion = motion ? loadMotionDeck() : null
  const surfaces = full && motion ? Promise.all([
    import('@/components/liquid-glass/glass-layer'),
    import('@/components/liquid-glass/glass-button'),
    import('@/components/liquid-glass/glass-button-group'),
    loadGlassTabs(),
    loadGlassSweep().catch(() => null),
    matchMedia('(min-width: 1024px)').matches ? import('@/components/liquid-glass/controls/Switch') : null,
    matchMedia('(min-width: 1024px)').matches ? import('@/components/liquid-glass/controls/glass/runtime') : null,
  ]) : null
  if (home && motion) {
    document.getElementById('main')?.removeAttribute('data-campus-start')
  }
  const critical = Array.from(document.querySelectorAll<HTMLImageElement>(
    '#campus-loader img, header img, [data-campus-photo]',
  ))
  if (home) {
    const mask = new Image()
    mask.crossOrigin = 'anonymous'
    const format = matchMedia('(max-aspect-ratio: 4/5)').matches ? 'm' : 'd'
    mask.src = `/media/campus-${format}-sky-mask.png`
    critical.push(mask)
  }
  const assets = Promise.all(critical.map(image => image.decode()))
  await Promise.all([fonts, surfaces, deckMotion, assets])
  if (home && motion) {
    while (getMotionEnabled() && !home.hasAttribute('data-camera-ready') && !signal.aborted) await frame()
    if (!getMotionEnabled() || signal.aborted) return
    const images = Array.from(home.querySelectorAll<HTMLImageElement>('[data-entrance] img'))
    await Promise.all(images.map(image => image.decode()))
  }

}

export function startCurtain() {
  const root = document.documentElement
  if (!root.hasAttribute('data-campus-loading')) return
  const controller = new AbortController()
  const signal = controller.signal
  let decoded = false
  function finish() {
    if (signal.aborted) return
    controller.abort()
    const reveal = () => {
      window.dispatchEvent(new Event('campus:ready'))
      // Pre-warm modal chunks on idle only when full Liquid Glass is active (0 KB in static/lite mode).
      if (getFxMode() === 'full' && getMotionEnabled()) {
        const warm = () => {
          if (getFxMode() !== 'full' || !getMotionEnabled()) return
          void import('@/pages/EventDetailPage').catch(() => {})
          void loadGlassDialog().catch(() => {})
        }
        setTimeout(warm, 50)
        // Warm sweep shaders well after the 1.24s hero entrance settles so they never contend with first-second frames.
        setTimeout(() => {
          if (getFxMode() !== 'full' || !getMotionEnabled()) return
          warmPageSweep(document.querySelector('header'), 'center')
        }, 2200)
      }
    }
    if (getFxMode() === 'full' && getMotionEnabled() && document.getElementById('home')) {
      runLoaderRevealSweep(reveal)
    } else {
      reveal()
    }
  }
  function revealIfReady() {
    if (!decoded || signal.aborted) return
    if (getFxMode() !== 'full' || !getMotionEnabled() || controlsDrawn()) finish()
  }
  function fallback() {
    if (signal.aborted) return
    setFxDegraded(true)
    pauseForPerformance()
    requestAnimationFrame(finish)
  }
  window.addEventListener('campus:timeout', () => {
    revealIfReady()
    if (!signal.aborted) fallback()
  }, { signal })
  window.addEventListener('pagehide', finish, { signal })
  async function boot() {
    await graphicsSettled()
    // Wait for the initial route to mount, including lazy direct links.
    while (!document.querySelector('main h1') && !signal.aborted) await frame()
    if (signal.aborted) return
    await frame()
    try {
      await prepare(signal)
    } catch {
      fallback()
      return
    }
    if (signal.aborted) return
    decoded = true
    // Listen to the actual first-draw signal, not a guessed shader duration.
    // Only the switch uses a 2D copy without the host signal.
    const changes = new MutationObserver(revealIfReady)
    changes.observe(document.getElementById('root')!, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['data-glass-ready', 'data-glass-host', 'data-deck-ready'],
    })
    signal.addEventListener('abort', () => changes.disconnect())
    revealIfReady()
    while (!signal.aborted) {
      await frame()
      revealIfReady()
    }
  }
  void boot()
}
