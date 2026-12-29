export type SceneListener = (progress: number) => void

let progress = 0
let inHoldWindow = true
let heroPinned = false
const listeners = new Set<SceneListener>()

export const SCENE_BANDS = {
  assembleEnd: 0.18,
  riseEnd: 0.36,
  holdEnd: 0.48,
  mediumEnd: 0.66,
  porticoEnd: 0.85,
  gateOpenStart: 0.88,
  thresholdExpandStart: 0.945,
} as const

export function getSceneProgress(): number {
  return progress
}

export function isHeroPinned(): boolean {
  return heroPinned
}

export function setHeroPinned(pinned: boolean): void {
  heroPinned = pinned
  if (!pinned) {
    inHoldWindow = true
  }
}

export function isInHoldWindow(): boolean {
  return inHoldWindow
}

export function setSceneProgress(p: number): void {
  const clamped = Math.max(0, Math.min(1, p))
  progress = clamped
  inHoldWindow =
    !heroPinned || (clamped >= SCENE_BANDS.riseEnd - 0.005 && clamped <= SCENE_BANDS.holdEnd + 0.005)
  for (const l of listeners) l(clamped)
}

export function subscribeSceneProgress(listener: SceneListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
