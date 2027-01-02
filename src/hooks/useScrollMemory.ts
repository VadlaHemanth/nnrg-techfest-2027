import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { getMotionEnabled } from '@/state/motion'
import { cancelSectionScroll, scrollToSection } from '@/lib/sectionScroll'

const PREFIX = 'nnrg.scroll.'

export function useScrollMemory() {
  const location = useLocation()
  const navType = useNavigationType()
  const lastKey = useRef<string | null>(null)
  const previous = useRef<HTMLElement | null>(null)
  const wasModal = useRef(false)
  const modalScrollY = useRef<number | null>(null)

  useLayoutEffect(() => {
    const mode = history.scrollRestoration
    history.scrollRestoration = 'manual'
    const onPop = () => {
      if (wasModal.current || history.state?.usr?.background) return
      const key = PREFIX + window.location.pathname + (history.state?.key || 'default')
      // Only intervene when React has not yet committed the intermediate PUSH
      // (so the location-keyed useLayoutEffect will not re-run for this POP).
      if (key !== lastKey.current) return
      try {
        const saved = sessionStorage.getItem(key)
        if (saved !== null && Number.isFinite(+saved)) {
          window.scrollTo({ top: Number(saved), behavior: 'instant' })
        }
      } catch {
        /* storage optional */
      }
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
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
        if (previous.current?.isConnected) previous.current.focus({ preventScroll: true })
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
    // A new document can reuse the router's "default" key from an older
    // visit in this tab. Only reloads and history traversal own that offset.
    const hadPrevious = lastKey.current !== null
    const fresh = lastKey.current === null &&
      (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate'
    let y: string | null = null
    try {
      // Playback moves the old entry to Events before the hash changes.
      // Back should restore where Explore was pressed, including mid-scroll.
      if (navType === 'PUSH' && lastKey.current && typeof location.state?.exploreFrom === 'number') {
        sessionStorage.setItem(lastKey.current, String(location.state.exploreFrom))
      }
      lastKey.current = key
      y = sessionStorage.getItem(key)
    } catch {
      /* The document still has working anchors without storage. */
    }
    const restore = !fresh && navType === 'POP' && y !== null && Number.isFinite(+y)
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
    // A link, the logo or the menu on a page that is already open glides to its section (also when
    // it is the current URL). Deep links, reloads, history traversal, Explore (which has already
    // glided) and filter changes keep their exact, immediate placement.
    const glide = hadPrevious && !fresh && !restore && !filtering && getMotionEnabled() &&
      typeof location.state?.exploreFrom !== 'number' && (navType === 'PUSH' || navType === 'REPLACE')
    let glided = false
    const apply = () => {
      if (glided) return
      if (restore) window.scrollTo({ top: Number(y), behavior: 'instant' })
      else if (id && !filtering) {
        if (glide) {
          glided = true
          scrollToSection(id)
        } else document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
      } else if (navType === 'PUSH' || (navType === 'REPLACE' && !filtering)) {
        if (glide) {
          glided = true
          scrollToSection(0)
        } else window.scrollTo({ top: 0, behavior: 'instant' })
      }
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
    // Events itself starts above the grid. Re-applying that anchor when
    // the deck finishes would pull a visitor back out of the hero.
    const deck = id && id !== 'departments' && !restore && !filtering &&
      document.querySelector('#departments .event-deck')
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
    const anchoredY = window.scrollY
    const frame = requestAnimationFrame(() => {
      // Do not undo a scroll back into the hero while the page is hydrating.
      if (id && !filtering && !restore && window.scrollY === anchoredY) apply()
      // Browser hash restoration can clear focus after the synchronous popstate commit.
      if (previous.current?.isConnected) previous.current.focus({ preventScroll: true })
      previous.current = null
    })
    // Sections below the fold skip layout until the jump makes them render.
    // Their real height then pushes the target down, so keep the target at
    // the header until the layout settles or the visitor takes over.
    const settle = new AbortController()
    if (id && !filtering && !restore && !glide) {
      const main = document.getElementById('main')
      const target = document.getElementById(id)
      if (main && target && typeof ResizeObserver !== 'undefined') {
        // Any scroll the hold did not make (the visitor, a reduced-motion
        // reset, a script) ends it, so it never fights another position.
        let expected = window.scrollY
        const follow = new ResizeObserver(() => {
          if (Math.abs(target.getBoundingClientRect().top - anchoredTop()) > 2) {
            target.scrollIntoView({ behavior: 'instant' })
            expected = window.scrollY
          }
        })
        const anchoredTop = () => parseFloat(getComputedStyle(target).scrollMarginTop) || 0
        follow.observe(main)
        const stop = () => {
          follow.disconnect()
          settle.abort()
        }
        const timer = window.setTimeout(stop, 1500)
        settle.signal.addEventListener('abort', () => {
          follow.disconnect()
          clearTimeout(timer)
        })
        for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
          window.addEventListener(type, stop, { passive: true, signal: settle.signal })
        }
        window.addEventListener('scroll', () => {
          if (Math.abs(window.scrollY - expected) > 2) stop()
        }, { passive: true, signal: settle.signal })
      }
    }
    document.addEventListener('click', remember, true)
    window.addEventListener('pagehide', save)
    return () => {
      if (glided) cancelSectionScroll()
      settle.abort()
      pending.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('click', remember, true)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [location, navType])
}
