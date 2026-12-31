import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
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

export function useGlassActive(options?: {
  deferUntilVisible?: boolean
  targetRef?: RefObject<HTMLElement | null>
}): boolean {
  const fx = useFxMode()
  const deferUntilVisible = Boolean(options?.deferUntilVisible)
  const targetRef = options?.targetRef

  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!deferUntilVisible || visible || fx !== 'full') return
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
  }, [deferUntilVisible, visible, fx, targetRef])

  return fx === 'full' && (!deferUntilVisible || visible || typeof IntersectionObserver === 'undefined')
}
