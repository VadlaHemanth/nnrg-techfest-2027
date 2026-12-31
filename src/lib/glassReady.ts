import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { useMotionEnabled } from '@/state/motion'
import { useFxMode } from '@/lib/fx'

const emptySubscribe = () => () => {}

let startupSettled =
  typeof document !== 'undefined' && !document.documentElement.hasAttribute('data-campus-loading')
const startupListeners = new Set<() => void>()
let startupListening = false

function ensureStartupListener() {
  if (startupSettled || startupListening || typeof window === 'undefined') return
  startupListening = true
  const release = () => {
    if (startupSettled) return
    // Yield one frame so the loader dissolve & first painted frame commit before WebGL compile begins.
    requestAnimationFrame(() => {
      if (startupSettled) return
      startupSettled = true
      for (const l of startupListeners) l()
      startupListeners.clear()
    })
  }
  if (!document.documentElement.hasAttribute('data-campus-loading')) {
    release()
    return
  }
  window.addEventListener('campus:ready', release, { once: true })
  window.addEventListener('campus:timeout', release, { once: true })
}

function subscribeStartup(listener: () => void): () => void {
  if (startupSettled || typeof window === 'undefined') return () => {}
  ensureStartupListener()
  startupListeners.add(listener)
  return () => {
    startupListeners.delete(listener)
  }
}

function getStartupSettled(): boolean {
  if (typeof document === 'undefined') return false
  if (!startupSettled && !document.documentElement.hasAttribute('data-campus-loading')) {
    ensureStartupListener()
  }
  return startupSettled
}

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

export function useGlassActive(options?: {
  deferUntilVisible?: boolean
  targetRef?: RefObject<HTMLElement | null>
}): boolean {
  const fx = useFxMode()
  const motion = useMotionEnabled()
  const hydrated = useHydrated()
  // Only subscribe to campus:ready when Liquid Glass is actually active; avoids
  // triggering a full-tree Button/Tabs re-render on default/mobile devices at reveal.
  const revealed = useSyncExternalStore(
    fx === 'full' ? subscribeStartup : emptySubscribe,
    fx === 'full' ? getStartupSettled : () => false,
    () => false,
  )
  const deferUntilVisible = Boolean(options?.deferUntilVisible)
  const targetRef = options?.targetRef

  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!deferUntilVisible || visible || !hydrated || !revealed || fx !== 'full') return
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
  }, [deferUntilVisible, visible, hydrated, revealed, fx, targetRef])

  if (!motion || !hydrated || !revealed || fx !== 'full') return false
  if (deferUntilVisible) return visible
  return true
}
