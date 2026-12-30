import { useSyncExternalStore } from 'react'
import type { FestEvent } from '@/data/types'
import { runRadialSweep } from '@/lib/glassSweep'

export interface RegisterRedirectState {
  event: FestEvent
  returnFocusTo: HTMLElement | null
  startedAt: number
}

let current: RegisterRedirectState | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function getRegisterRedirect(): RegisterRedirectState | null {
  return current
}

export function closeRegisterRedirect(): void {
  const prev = current
  if (!prev) return
  current = null
  emit()
  if (prev.returnFocusTo?.isConnected) {
    requestAnimationFrame(() => prev.returnFocusTo?.focus({ preventScroll: true }))
  }
}

export function startRegisterRedirect(event: FestEvent, triggerEl?: HTMLElement | null): void {
  const open = () => {
    current = {
      event,
      returnFocusTo: triggerEl ?? (document.activeElement as HTMLElement | null),
      startedAt: Date.now(),
    }
    emit()
  }
  runRadialSweep(triggerEl, open)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useRegisterRedirect(): RegisterRedirectState | null {
  return useSyncExternalStore(subscribe, getRegisterRedirect, () => null)
}
