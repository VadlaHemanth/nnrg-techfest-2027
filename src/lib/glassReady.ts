import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { useMotionEnabled } from '@/state/motion'
import { useFxMode } from '@/lib/fx'

const emptySubscribe = () => () => {}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
}

export function useMediaQuery(query: string, serverDefault = false): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === 'undefined') return () => {}
      const mq = window.matchMedia(query)
      mq.addEventListener?.('change', onStoreChange)
      return () => mq.removeEventListener?.('change', onStoreChange)
    },
    () => {
      if (typeof window === 'undefined') return serverDefault
      return window.matchMedia(query).matches
    },
    () => serverDefault,
  )
}

let postPaintReady = false
let postPaintScheduled = false
const postPaintListeners = new Set<() => void>()

function triggerPostPaint() {
  if (postPaintReady) return
  postPaintReady = true
  for (const l of postPaintListeners) l()
}

function ensurePostPaintScheduled() {
  if (postPaintReady || postPaintScheduled || typeof window === 'undefined') return
  postPaintScheduled = true

  let timer = 0
  let pressed = false
  const down = () => { pressed = true }
  const release = () => {
    pressed = false
    window.clearTimeout(timer)
    timer = window.setTimeout(fire, 80)
  }
  function fire() {
    if (pressed) return
    window.removeEventListener('pointerdown', down)
    window.removeEventListener('pointerup', release)
    window.removeEventListener('pointercancel', release)
    triggerPostPaint()
  }
  window.addEventListener('pointerdown', down, { passive: true })
  window.addEventListener('pointerup', release, { passive: true })
  window.addEventListener('pointercancel', release, { passive: true })

  const isQa = new URLSearchParams(window.location.search).get('qa') === '1'
  const isFineDesktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const delayMs = isQa ? 600 : isFineDesktop ? 850 : 3200

  requestAnimationFrame(() => {
    timer = window.setTimeout(fire, delayMs)
  })
}

function subscribePostPaint(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  ensurePostPaintScheduled()
  postPaintListeners.add(listener)
  return () => {
    postPaintListeners.delete(listener)
  }
}

export function useGlassActive(options?: {
  deferUntilVisible?: boolean
  targetRef?: RefObject<HTMLElement | null>
}): boolean {
  const fx = useFxMode()
  const motion = useMotionEnabled()
  const hydrated = useHydrated()
  const deferUntilVisible = Boolean(options?.deferUntilVisible)
  const targetRef = options?.targetRef

  const postPaint = useSyncExternalStore(
    subscribePostPaint,
    () => postPaintReady,
    () => false,
  )

  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!deferUntilVisible || visible || !hydrated || fx !== 'full') return
    const el = targetRef?.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true)
          io.disconnect()
        }
      },
      { rootMargin: '600px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [deferUntilVisible, visible, hydrated, fx, targetRef])

  if (!motion || !hydrated || fx !== 'full') return false
  if (deferUntilVisible) return visible && postPaint
  return postPaint
}
