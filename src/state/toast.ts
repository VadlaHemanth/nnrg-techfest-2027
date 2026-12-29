import { useSyncExternalStore } from 'react'
import { removeSavedEvent, saveEvent } from './saved'

export interface ToastMessage {
  id: number
  title: string
  description?: string
  undoLabel?: string
  onUndo?: () => void
  tone?: 'info' | 'warning'
}

let nextId = 1
let activeToast: ToastMessage | null = null
let timer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function showToast(msg: Omit<ToastMessage, 'id'>, durationMs = 4200): void {
  if (timer) clearTimeout(timer)
  activeToast = { ...msg, id: nextId++ }
  emit()
  timer = setTimeout(() => {
    activeToast = null
    timer = null
    emit()
  }, durationMs)
}

export function dismissToast(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (activeToast) {
    activeToast = null
    emit()
  }
}

export function notifyBookmark(eventName: string, saved: boolean, eventId: string): void {
  showToast({
    title: saved ? `Saved ${eventName}` : `Removed ${eventName}`,
    description: saved ? 'Added to your Saved list.' : 'Removed from your Saved list.',
    undoLabel: 'Undo',
    onUndo: () => {
      if (saved) removeSavedEvent(eventId)
      else saveEvent(eventId)
    },
  })
}

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getActiveToast(): ToastMessage | null {
  return activeToast
}

export function useActiveToast(): ToastMessage | null {
  return useSyncExternalStore(subscribeToast, getActiveToast, () => null)
}
