import { useSyncExternalStore } from 'react'
import { refreshAllGlass, runThemeSweep } from '@/lib/glassSweep'

export type ThemeMode = 'dark' | 'light'

const STORAGE_KEY = 'nnrg.theme.v1'
const DEFAULT_THEME: ThemeMode = 'dark'

const listeners = new Set<() => void>()

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return DEFAULT_THEME
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // ignore storage restrictions
  }
  return document.documentElement.classList.contains('dark') ? 'dark' : DEFAULT_THEME
}

let currentTheme: ThemeMode = readInitialTheme()

function syncFavicons(mode: ThemeMode) {
  if (typeof document === 'undefined') return
  const t = mode === 'light' ? 'light' : 'dark'
  const hrefs: Record<string, string> = {
    webp: `/media/favicon-${t}.webp`,
    '64': `/media/favicon-${t}-64.png`,
    '192': `/media/favicon-${t}-192.png`,
    apple: `/media/apple-touch-icon-${t}.png`,
  }
  document.querySelectorAll<HTMLLinkElement>('link[data-favicon]').forEach((el) => {
    const key = el.getAttribute('data-favicon')
    const href = key ? hrefs[key] : undefined
    if (href && el.getAttribute('href') !== href) el.setAttribute('href', href)
  })
}

function syncDocumentTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', mode === 'dark')
  root.dataset.theme = mode
  root.style.colorScheme = mode
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', mode === 'dark' ? '#0B070A' : '#FAF8F5')
  }
  syncFavicons(mode)
}

if (typeof document !== 'undefined') {
  syncDocumentTheme(currentTheme)
}

export function getTheme(): ThemeMode {
  return currentTheme
}

export function setTheme(mode: ThemeMode): void {
  currentTheme = mode
  syncDocumentTheme(mode)
  try {
    window.localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // ignore storage restrictions
  }
  for (const listener of listeners) listener()
  // Finish CSS transitions started by the theme swap before paint (from MIT reference
  // bilalgursen/liquid-glass src/site/theme.ts) so colors swap crisply without smearing.
  if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined') {
    const swap = new ResizeObserver(() => {
      swap.disconnect()
      if (typeof document.getAnimations === 'function') {
        for (const a of document.getAnimations()) {
          if (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition) a.finish()
        }
      }
    })
    swap.observe(document.documentElement)
  }
  refreshAllGlass()
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark'
  setTheme(next)
  return next
}

export function toggleThemeWithSweep(originEl?: Element | null): void {
  const next: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark'
  runThemeSweep(originEl, next, () => {
    setTheme(next)
  })
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (typeof window === 'undefined') return () => listeners.delete(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
      currentTheme = e.newValue
      syncDocumentTheme(currentTheme)
      listener()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useTheme(): ThemeMode {
  return useSyncExternalStore(subscribe, getTheme, () => DEFAULT_THEME)
}
