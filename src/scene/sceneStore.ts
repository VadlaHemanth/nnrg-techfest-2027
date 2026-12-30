export type SceneListener = (progress: number) => void

let progress = 0
let heroPinned = false
let titleRevealed = false
const listeners = new Set<SceneListener>()

export const SCENE_BANDS = {
  titleExitEnd: 0.22,
  porticoBlendStart: 0.42,
  porticoBlendEnd: 0.56,
  gateOpenStart: 0.78,
  gateOpenEnd: 0.91,
  thresholdExpandStart: 0.88,
} as const

function emit() {
  for (const l of listeners) l(progress)
}

export function getSceneProgress(): number {
  return progress
}

export function isHeroPinned(): boolean {
  return heroPinned
}

export function setHeroPinned(pinned: boolean): void {
  heroPinned = pinned
  emit()
}

export function isTitleRevealed(): boolean {
  return titleRevealed
}

export function setTitleRevealed(revealed: boolean): void {
  if (titleRevealed === revealed) return
  titleRevealed = revealed
  emit()
}

export function isTitleVisible(): boolean {
  return heroPinned && titleRevealed && progress <= SCENE_BANDS.titleExitEnd
}

export function isInHoldWindow(): boolean {
  return isTitleVisible()
}

export function setSceneProgress(p: number): void {
  const clamped = Math.max(0, Math.min(1, p))
  progress = clamped
  if (typeof window !== 'undefined' && window.location.search.includes('qa=1')) {
    ;(window as unknown as { __nnrgProgress?: number }).__nnrgProgress = clamped
  }
  emit()
}

export function subscribeSceneProgress(listener: SceneListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
