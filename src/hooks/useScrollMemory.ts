import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

const PREFIX = 'nnrg.scroll.'

export function useScrollMemory() {
  const location = useLocation()
  const navType = useNavigationType()
  const previous = useRef<HTMLElement | null>(null)
  const wasModal = useRef(false)
  const modalScrollY = useRef<number | null>(null)

  useLayoutEffect(() => {
    const mode = history.scrollRestoration
    history.scrollRestoration = 'manual'
    return () => {
      history.scrollRestoration = mode
    }
  }, [])

  useLayoutEffect(() => {
    const modal = Boolean(location.state?.background)
    if (modal) {
      if (!wasModal.current) {
        wasModal.current = true
        modalScrollY.current = window.scrollY
      }
      const trigger = document.activeElement
      if (trigger instanceof HTMLElement && trigger.closest('main')) previous.current = trigger
      return
    }
    if (wasModal.current) {
      wasModal.current = false
      const targetY = modalScrollY.current
      modalScrollY.current = null
      const hold = () => {
        if (targetY !== null && Math.abs(window.scrollY - targetY) > 1) {
          window.scrollTo({ top: targetY, behavior: 'instant' })
        }
      }
      hold()
      let f2 = 0
      const f1 = requestAnimationFrame(() => {
        hold()
        f2 = requestAnimationFrame(() => {
          hold()
          if (previous.current?.isConnected) previous.current.focus({ preventScroll: true })
          previous.current = null
        })
      })
      return () => {
        cancelAnimationFrame(f1)
        cancelAnimationFrame(f2)
      }
    }
    const key = PREFIX + location.pathname + location.key
    let y: string | null = null
    try {
      y = sessionStorage.getItem(key)
    } catch {
      /* The document still has working anchors without storage. */
    }
    const restore = navType === 'POP' && y !== null && Number.isFinite(+y)
    const filtering = navType === 'REPLACE' && location.state?.filterChange
    const hash = location.hash.slice(1).split('?')[0]
    const id = hash === 'events' ? 'departments' : hash
    const save = () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY))
      } catch {
        /* storage disabled */
      }
    }
    const remember = (event: MouseEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="/events/"]')
      if (link) previous.current = link
    }
    const apply = () => {
      if (restore) window.scrollTo({ top: Number(y), behavior: 'instant' })
      else if (id && !filtering) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
      else if (navType === 'PUSH' || (navType === 'REPLACE' && !filtering))
        window.scrollTo({ top: 0, behavior: 'instant' })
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
    // On a cold hash visit the SSR section can exist before its preceding
    // event grid hydrates. Re-align once the grid has its measured height.
    const deck = id && !restore && !filtering && document.querySelector('#departments .event-deck')
    const pending = new AbortController()
    if (deck && !deck.hasAttribute('data-deck-ready')) {
      const ready = new MutationObserver(() => {
        ready.disconnect()
        document.fonts.ready.then(() => {
          if (!pending.signal.aborted) apply()
          pending.abort()
        })
      })
      ready.observe(deck, { attributes: true, attributeFilter: ['data-deck-ready'] })
      pending.signal.addEventListener('abort', () => ready.disconnect())
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
        window.addEventListener(type, () => pending.abort(), { passive: true, signal: pending.signal })
      }
    }
    const frame = requestAnimationFrame(() => {
      if (id && !filtering && !restore) apply()
      // Browser hash restoration can clear focus after the synchronous popstate commit.
      if (previous.current?.isConnected) previous.current.focus({ preventScroll: true })
      previous.current = null
    })
    document.addEventListener('click', remember, true)
    window.addEventListener('pagehide', save)
    return () => {
      pending.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('click', remember, true)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [location, navType])
}
