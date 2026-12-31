import { useEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

export function useExploreEvents() {
  const navigate = useNavigate()
  const location = useLocation()
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [location.key])

  return (event: MouseEvent<HTMLElement>) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const home = document.getElementById('home')
    const events = document.getElementById('departments')
    if (!home || !events) return
    event.preventDefault()
    active.current?.abort()

    const from = scrollY
    const target = events.getBoundingClientRect().top + from - parseFloat(getComputedStyle(events).scrollMarginTop)
    const finish = () => {
      try {
        sessionStorage.setItem('nnrg.scroll.' + location.pathname + location.key, String(from))
      } catch {
        /* storage optional */
      }
      navigate({ pathname: '/', hash: '#departments', search: location.search }, {
        state: { exploreFrom: from },
      })
      const heading = document.getElementById('events-heading')
      heading?.setAttribute('tabindex', '-1')
      heading?.focus({ preventScroll: true })
    }
    if (!getMotionEnabled() || target <= from + 1) return finish()

    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    const cancel = () => controller.abort()
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate', 'hashchange', 'pagehide']) {
      window.addEventListener(type, cancel, { capture: true, passive: true, signal })
    }
    document.addEventListener('visibilitychange', cancel, { signal })
    const unsubscribe = subscribeMotion(cancel)
    let frame = 0
    signal.addEventListener('abort', () => {
      unsubscribe()
      cancelAnimationFrame(frame)
      active.current = null
    })

    // Smooth, interruptible playback across title rise, gentle zoom, and seamless fade into Events.
    const distance = target - from
    const duration = Math.max(850, Math.min(2600, 2350 * distance / home.offsetHeight))
    let elapsed = 0
    let previous = 0
    function tick(now: number) {
      if (signal.aborted) return
      if (previous) elapsed += Math.min(now - previous, 64)
      previous = now
      const t = Math.min(1, elapsed / duration)
      const ease = t < 0.1 ? (t * t) / 0.18 : t > 0.9 ? 1 - (1 - t) ** 2 / 0.18 : (t - 0.05) / 0.9
      window.scrollTo({ top: from + distance * ease, behavior: 'instant' })
      if (t === 1) {
        cancel()
        finish()
      } else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
}
