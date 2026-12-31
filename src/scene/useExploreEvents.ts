import { useEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

export const LIFT_END = 0.42
export const ZOOM_END = 0.82
export const FADE_START = 0.84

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

    // Keep the native scroll range. Each leg plays only its remaining fraction
    // when Explore is pressed partway through a manual scroll.
    const track = home.offsetHeight - home.firstElementChild!.clientHeight
    const stops = [
      [track * LIFT_END, 1300],
      [track * ZOOM_END, 1100],
      [track * FADE_START, 60],
      [track, 360],
      [target, 920],
    ]
    let leg = 0
    while (stops[leg][0] <= from) leg++
    const start = leg ? stops[leg - 1][0] : 0
    let elapsed = stops[leg][1] * (from - start) / (stops[leg][0] - start)
    let previous = 0
    function tick(now: number) {
      if (signal.aborted) return
      if (previous) elapsed += Math.min(now - previous, 64)
      previous = now
      while (leg < stops.length - 1 && elapsed >= stops[leg][1]) {
        elapsed -= stops[leg++][1]
      }
      const [end, duration] = stops[leg]
      const begin = leg ? stops[leg - 1][0] : 0
      const t = Math.min(1, elapsed / duration)
      // HeroScene eases the camera. Only ease the final move to the heading here.
      const progress = leg === stops.length - 1 ? t * t * (3 - 2 * t) : t
      window.scrollTo({ top: begin + (end - begin) * progress, behavior: 'instant' })
      if (t === 1) {
        cancel()
        finish()
      } else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
}
