import { useLayoutEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { setFxDegraded, useFxMode } from '@/lib/fx'
import { getGlassStatus, isGlassPreparing } from '@/state/glass'
import { PAGE_HOSTS, paintNextGlass } from './glassPaint'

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

// Wrappers describe only mounted controls. Visibility is managed by the
// renderer after its first paint, not by a second set of scroll observers.
export function useGlassActive(_options?: {
  deferUntilVisible?: boolean
  targetRef?: RefObject<HTMLElement | null>
}): boolean {
  return useFxMode() === 'full'
}

let pending = 0

// Share imports across instances and switches. Count a wrapper until React
// actually commits its loaded component (or the wrapper leaves the page).
export function glassModule<T>(load: () => Promise<T>) {
  let cached: T | undefined
  let task: Promise<T> | undefined
  return function useModule(enabled: boolean) {
    const [value, setValue] = useState(() => cached)
    useLayoutEffect(() => {
      if (!enabled || value) return
      let current = true
      pending++
      task ??= load().then(mod => cached = mod)
      task.then(mod => {
        if (current) setValue(() => mod)
      }, () => {
        if (current) setFxDegraded(true)
      })
      return () => {
        current = false
        pending--
      }
    }, [enabled, value])
    return enabled ? value : undefined
  }
}

export const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

// Both initial load and changes of preference cross this same barrier.
// Check again after a paint: a suspended layer can commit a new host, and
// the browser can discover another font as that host is laid out.
export async function waitForGlass(signal: AbortSignal) {
  let painted = false
  while (!signal.aborted) {
    await nextFrame()
    if (signal.aborted) return
    const full = getGlassStatus().mode === 'webgl'
    const drawn = full ? paintNextGlass() : !document.querySelector(PAGE_HOSTS)
    const ready = drawn && !isGlassPreparing() && !pending && document.fonts.status !== 'loading'
    if (painted && ready) return
    painted = ready
  }
}
