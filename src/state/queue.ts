import { useSyncExternalStore } from 'react'
import { EVENT_BY_ID } from '@/data/events'

const STORAGE_KEY = 'nnrg.queue.v1'

export interface QueueState {
  v: 1
  ids: string[]
  index: number
  done: string[]
  skipped: string[]
}

const EMPTY_QUEUE: QueueState = { v: 1, ids: [], index: 0, done: [], skipped: [] }

let initialized = false
let state: QueueState = EMPTY_QUEUE
let storageAvailable = true
const listeners = new Set<() => void>()

function emit() {
  state = {
    v: 1,
    ids: [...state.ids],
    index: state.index,
    done: [...state.done],
    skipped: [...state.skipped],
  }
  for (const l of listeners) l()
}

function sanitizeIds(arr: unknown): string[] {
  if (!Array.isArray(arr)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of arr) {
    if (typeof id === 'string' && Object.hasOwn(EVENT_BY_ID, id) && !seen.has(id)) {
      seen.add(id)
      out.push(id)
    }
  }
  return out
}

function parse(raw: string | null): QueueState {
  if (!raw) return EMPTY_QUEUE
  try {
    const p = JSON.parse(raw) as Partial<QueueState>
    if (p?.v !== 1) return EMPTY_QUEUE
    const ids = sanitizeIds(p.ids)
    const idSet = new Set(ids)
    const done = sanitizeIds(p.done).filter((id) => idSet.has(id))
    const skipped = sanitizeIds(p.skipped).filter((id) => idSet.has(id))
    const idx = typeof p.index === 'number' && p.index >= 0 ? Math.min(p.index, Math.max(0, ids.length - 1)) : 0
    return { v: 1, ids, index: idx, done, skipped }
  } catch {
    return EMPTY_QUEUE
  }
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    storageAvailable = true
  } catch {
    storageAvailable = false
  }
}

function ensureInit() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  try {
    state = parse(window.localStorage.getItem(STORAGE_KEY))
    storageAvailable = true
  } catch {
    state = EMPTY_QUEUE
    storageAvailable = false
  }
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) {
      state = parse(ev.newValue)
      emit()
    }
  })
}

export function getQueueState(): QueueState {
  if (typeof window === 'undefined') return EMPTY_QUEUE
  ensureInit()
  return state
}

export function isQueueStorageAvailable(): boolean {
  if (typeof window === 'undefined') return true
  ensureInit()
  return storageAvailable
}

export function subscribeQueue(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  ensureInit()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useQueue(): QueueState {
  return useSyncExternalStore(subscribeQueue, getQueueState, () => EMPTY_QUEUE)
}

export function startQueue(ids: readonly string[]): void {
  ensureInit()
  const clean = sanitizeIds(ids)
  state = { v: 1, ids: clean, index: 0, done: [], skipped: [] }
  persist()
  emit()
}

export function addToQueue(id: string): void {
  if (!Object.hasOwn(EVENT_BY_ID, id)) return
  ensureInit()
  if (state.ids.includes(id)) return
  state = { ...state, ids: [...state.ids, id] }
  persist()
  emit()
}

export function removeFromQueue(id: string): void {
  ensureInit()
  const nextIds = state.ids.filter((x) => x !== id)
  const nextDone = state.done.filter((x) => x !== id)
  const nextSkipped = state.skipped.filter((x) => x !== id)
  const nextIdx = Math.min(state.index, Math.max(0, nextIds.length - 1))
  state = { v: 1, ids: nextIds, index: nextIdx, done: nextDone, skipped: nextSkipped }
  persist()
  emit()
}

export function setQueueIndex(idx: number): void {
  ensureInit()
  if (state.ids.length === 0) return
  state = { ...state, index: Math.max(0, Math.min(state.ids.length - 1, idx)) }
  persist()
  emit()
}

function advanceIndex(from: number, ids: string[], done: string[], skipped: string[]): number {
  for (let i = 1; i <= ids.length; i++) {
    const cand = (from + i) % ids.length
    if (!done.includes(ids[cand]) && !skipped.includes(ids[cand])) return cand
  }
  return Math.min(from + 1, ids.length - 1)
}

export function markCurrentDoneAndNext(): void {
  ensureInit()
  const cur = state.ids[state.index]
  if (!cur) return
  const nextDone = state.done.includes(cur) ? state.done : [...state.done, cur]
  const nextSkipped = state.skipped.filter((x) => x !== cur)
  const nextIdx = advanceIndex(state.index, state.ids, nextDone, nextSkipped)
  state = { ...state, done: nextDone, skipped: nextSkipped, index: nextIdx }
  persist()
  emit()
}

export function skipCurrentAndNext(): void {
  ensureInit()
  const cur = state.ids[state.index]
  if (!cur) return
  const nextSkipped = state.skipped.includes(cur) ? state.skipped : [...state.skipped, cur]
  const nextDone = state.done.filter((x) => x !== cur)
  const nextIdx = advanceIndex(state.index, state.ids, nextDone, nextSkipped)
  state = { ...state, done: nextDone, skipped: nextSkipped, index: nextIdx }
  persist()
  emit()
}

export function toggleQueueDone(id: string): void {
  ensureInit()
  if (!state.ids.includes(id)) return
  const isDone = state.done.includes(id)
  const nextDone = isDone ? state.done.filter((x) => x !== id) : [...state.done, id]
  const nextSkipped = isDone ? state.skipped : state.skipped.filter((x) => x !== id)
  state = { ...state, done: nextDone, skipped: nextSkipped }
  persist()
  emit()
}

export function clearQueue(): void {
  ensureInit()
  state = EMPTY_QUEUE
  persist()
  emit()
}
