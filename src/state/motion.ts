import { useSyncExternalStore } from 'react'

export type MotionChoice = 'on' | 'off'

const STORAGE_KEY = 'nnrg.motion.v1'
type Listener = () => void

let initialized = false
let userChoice: MotionChoice | null = null
let osReduced = false
let effective: boolean = true
const listeners = new Set<Listener>()

function syncHtmlClass(on: boolean) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('motion-off', !on)
  document.documentElement.dataset.motion = on ? 'on' : 'off'
}

function readStored(): MotionChoice | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    return v === 'on' || v === 'off' ? v : null
  } catch {
    return null
  }
}

function recompute() {
  const next = userChoice ? userChoice === 'on' : !osReduced
  if (next !== effective) {
    effective = next
    syncHtmlClass(effective)
    for (const l of listeners) l()
  } else {
    syncHtmlClass(effective)
  }
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  userChoice = readStored()
  try {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    osReduced = mq.matches
    const onMq = (e: MediaQueryListEvent) => {
      osReduced = e.matches
      recompute()
    }
    mq.addEventListener?.('change', onMq)
  } catch {
    osReduced = false
  }

  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) {
      userChoice = ev.newValue === 'on' || ev.newValue === 'off' ? ev.newValue : null
      recompute()
    }
  })

  effective = userChoice ? userChoice === 'on' : !osReduced
  syncHtmlClass(effective)
}

export function getMotionEnabled(): boolean {
  if (typeof window === 'undefined') return true
  ensureInit()
  return effective
}

export function setMotionEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return
  ensureInit()
  const val: MotionChoice = enabled ? 'on' : 'off'
  userChoice = val
  try {
    window.localStorage.setItem(STORAGE_KEY, val)
  } catch {
    // storage unavailable; still apply for session
  }
  recompute()
}

export function subscribeMotion(listener: Listener): () => void {
  if (typeof window === 'undefined') return () => {}
  ensureInit()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useMotionEnabled(): boolean {
  return useSyncExternalStore(subscribeMotion, getMotionEnabled, () => true)
}
