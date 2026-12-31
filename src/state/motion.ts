import { useSyncExternalStore } from 'react'
import { defaultMotion, onGraphicsReady } from '@/lib/capabilities'

export type MotionChoice = 'on' | 'off'

const STORAGE_KEY = 'nnrg.motion.v1'
type Listener = () => void

let initialized = false
let userChoice: MotionChoice | null = null
let osReduced = false
let effective = true
let pausedForPerformance = false

function shouldMove() {
  return !osReduced && !pausedForPerformance && (userChoice ? userChoice === 'on' : defaultMotion())
}

export function pauseForPerformance() {
  ensureInit()
  pausedForPerformance = true
  recompute()
}
const listeners = new Set<Listener>()
const interactionListeners = new Set<Listener>()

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

// Capture before the root class collapses the camera. Preserve the card being read,
// or the section's top when the stack is still assembled.
function capturePosition() {
  const here = document.querySelector<HTMLElement>('main')
  if (!here) return
  const top = document.querySelector('header')?.offsetHeight ?? 0
  const section = Array.from(here.querySelectorAll<HTMLElement>('section[id]')).find(
    (el) => el.getBoundingClientRect().bottom > top + 4,
  )
  if (!section) return
  if (section.id === 'home') {
    const track = section.offsetHeight - (section.firstElementChild?.clientHeight ?? innerHeight)
    const hold = track > 0 ? Math.min(1, scrollY / track) : 0.42
    return () =>
      window.scrollTo({ top: Math.max(0, section.offsetHeight - (section.firstElementChild?.clientHeight ?? innerHeight)) * hold, behavior: 'instant' })
  }
  const browsing = section.id === 'departments' && section.getBoundingClientRect().top < -120
  const card =
    browsing &&
    Array.from(section.querySelectorAll<HTMLElement>('[data-deck-card]')).find(
      (el) => el.getBoundingClientRect().bottom > top + 40,
    )
  const target = card || section
  const y = target.getBoundingClientRect().top
  return () => {
    if (target.isConnected)
      window.scrollBy({ top: target.getBoundingClientRect().top - y, behavior: 'instant' })
  }
}

function recompute(initialProbe = false) {
  const next = shouldMove()
  if (next !== effective) {
    const restore = initialProbe && scrollY === 0 ? null : capturePosition()
    effective = next
    syncHtmlClass(effective)
    for (const l of listeners) l()
    if (restore) requestAnimationFrame(restore)
  } else {
    syncHtmlClass(effective)
  }
  for (const listener of interactionListeners) listener()
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  userChoice = readStored()
  onGraphicsReady(() => recompute(true))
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

  effective = shouldMove()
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
  pausedForPerformance = false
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

function subscribeInteractionMotion(listener: Listener): () => void {
  ensureInit()
  interactionListeners.add(listener)
  return () => interactionListeners.delete(listener)
}

function getInteractionMotionEnabled() {
  ensureInit()
  return !osReduced && userChoice !== 'off'
}

// Lightweight feedback can run when the device skips the heavier page effects.
export function useInteractionMotionEnabled(): boolean {
  return useSyncExternalStore(subscribeInteractionMotion, getInteractionMotionEnabled, () => true)
}
