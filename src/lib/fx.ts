import { useSyncExternalStore } from 'react'
import { getGlassStatus, setGlassDegraded, subscribeGlass } from '@/state/glass'

export type FxMode = 'full' | 'lite'

export function getFxMode(): FxMode {
  if (typeof window === 'undefined') return 'lite'
  return getGlassStatus().mode === 'webgl' ? 'full' : 'lite'
}

export function setFxDegraded(degraded: boolean): void {
  setGlassDegraded(degraded)
}

export function subscribeFx(listener: () => void): () => void {
  return subscribeGlass(listener)
}

export function useFxMode(): FxMode {
  return useSyncExternalStore(subscribeFx, getFxMode, () => 'lite')
}
