import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

const PREFIX = 'nnrg.scroll.'

export function useScrollMemory() {
  const location = useLocation()
  const navType = useNavigationType()
  const lastKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const key = location.key || `${location.pathname}${location.search}`

    // Save outgoing scroll position on unload/navigation
    const saveNow = () => {
      try {
        window.sessionStorage.setItem(`${PREFIX}${key}`, String(Math.round(window.scrollY)))
      } catch {
        // ignore storage restrictions
      }
    }

    const onScroll = () => saveNow()
    window.addEventListener('scroll', onScroll, { passive: true })

    // On POP (Back/Forward), restore saved Y after layout settles
    if (navType === 'POP' && lastKeyRef.current !== key) {
      let savedY: number | null = null
      try {
        const raw = window.sessionStorage.getItem(`${PREFIX}${key}`)
        if (raw !== null) savedY = Number(raw)
      } catch {
        savedY = null
      }
      if (savedY !== null && Number.isFinite(savedY)) {
        const target = savedY
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            window.scrollTo({ top: target, behavior: 'auto' })
          })
        })
      }
    } else if (navType === 'PUSH' && !location.hash) {
      // Only scroll to top for real route pushes (not modal background openings)
      const isModal = Boolean((location.state as { background?: unknown } | null)?.background)
      if (!isModal && lastKeyRef.current !== key) {
        window.scrollTo({ top: 0, behavior: 'auto' })
      }
    }

    lastKeyRef.current = key
    return () => {
      saveNow()
      window.removeEventListener('scroll', onScroll)
    }
  }, [location.key, location.pathname, location.search, location.hash, location.state, navType])
}
