import { useSyncExternalStore } from 'react'
import { EVENT_BY_ID } from '@/data/events'

const STORAGE_KEY = 'nnrg.saved.v1'
const EMPTY_IDS: readonly string[] = []

interface StoredSaved {
  v: 1
  ids: string[]
  updatedAt: string
}

export interface SavedSnapshot {
  ids: readonly string[]
  storageAvailable: boolean
}

let initialized = false
let ids: string[] = []
let storageAvailable = true
let snapshot: SavedSnapshot = { ids: EMPTY_IDS, storageAvailable: true }
const listeners = new Set<() => void>()

function emit() {
  snapshot = { ids: [...ids], storageAvailable }
  for (const l of listeners) l()
}

function parseSaved(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSaved>
    if (parsed?.v !== 1 || !Array.isArray(parsed.ids)) return []
    const seen = new Set<string>()
    const valid: string[] = []
    for (const id of parsed.ids) {
      if (typeof id === 'string' && Object.hasOwn(EVENT_BY_ID, id) && !seen.has(id)) {
        seen.add(id)
        valid.push(id)
      }
    }
    return valid
  } catch {
    return []
  }
}

function persist(next: string[]) {
  try {
    const payload: StoredSaved = { v: 1, ids: next, updatedAt: new Date().toISOString() }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    storageAvailable = true
  } catch {
    storageAvailable = false
  }
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    ids = parseSaved(raw)
    storageAvailable = true
  } catch {
    ids = []
    storageAvailable = false
  }
  snapshot = ids.length || !storageAvailable ? { ids: [...ids], storageAvailable } : SERVER_SNAPSHOT

  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) {
      ids = parseSaved(ev.newValue)
      emit()
    }
  })
}

const SERVER_SNAPSHOT: SavedSnapshot = { ids: EMPTY_IDS, storageAvailable: true }

export function getSavedSnapshot(): SavedSnapshot {
  if (typeof window === 'undefined') return SERVER_SNAPSHOT
  ensureInit()
  return snapshot
}

export function subscribeSaved(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  ensureInit()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSaved(): SavedSnapshot {
  return useSyncExternalStore(subscribeSaved, getSavedSnapshot, () => SERVER_SNAPSHOT)
}

export function isSaved(id: string): boolean {
  return getSavedSnapshot().ids.includes(id)
}

export function saveEvent(id: string): boolean {
  if (!Object.hasOwn(EVENT_BY_ID, id)) return false
  ensureInit()
  if (ids.includes(id)) return false
  ids = [id, ...ids]
  persist(ids)
  emit()
  return true
}

export function removeSavedEvent(id: string): boolean {
  ensureInit()
  if (!ids.includes(id)) return false
  ids = ids.filter((x) => x !== id)
  persist(ids)
  emit()
  return true
}

export function toggleSavedEvent(id: string): boolean {
  ensureInit()
  if (ids.includes(id)) {
    removeSavedEvent(id)
    return false
  }
  saveEvent(id)
  return true
}

export function restoreSavedIds(prevIds: readonly string[]): void {
  ensureInit()
  ids = prevIds.filter((id) => Boolean(Object.hasOwn(EVENT_BY_ID, id)))
  persist(ids)
  emit()
}

export function clearAllSaved(): string[] {
  ensureInit()
  const prev = [...ids]
  ids = []
  persist(ids)
  emit()
  return prev
}
