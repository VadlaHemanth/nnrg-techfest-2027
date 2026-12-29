import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

const PREFIX = 'nnrg.scroll.'

export function useScrollMemory() {
  const location = useLocation()
  const navType = useNavigationType()
  const previous = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const modal = Boolean(location.state?.background)
    if (modal) {
      previous.current = document.activeElement as HTMLElement
      return
    }
    const key = PREFIX + location.pathname + location.key
    let y: string | null = null
    try {
      y = sessionStorage.getItem(key)
    } catch { /* The document still has working anchors without storage. */ }
    const restore = navType === 'POP' && y !== null && Number.isFinite(+y)
    const hash = location.hash.slice(1)
    const id = hash === 'events' ? 'departments' : hash
    const save = () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY))
      } catch { /* storage disabled */ }
    }
    const apply = () => {
      if (restore) window.scrollTo({ top: Number(y), behavior: 'instant' })
      else if (id && navType !== 'REPLACE')
        document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
      else if (navType === 'PUSH') window.scrollTo({ top: 0, behavior: 'instant' })
      if (previous.current?.isConnected) previous.current.focus({ preventScroll: true })
      previous.current = null
    }
    // Wait for lazy route content, including the measured deck on a deep link.
    const observer = new MutationObserver(() => {
      if (document.getElementById('main')) {
        observer.disconnect()
        apply()
      }
    })
    if (document.getElementById('main')) apply()
    else observer.observe(document.getElementById('root')!, { childList: true, subtree: true })
    const frame = requestAnimationFrame(() => {
      if (id && navType !== 'REPLACE' && !restore) apply()
    })
    window.addEventListener('pagehide', save)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [location, navType])
}
