import { useEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

export const LIFT_END = 0.42
export const FADE_START = 0.84

export function useExploreEvents() {
  const navigate = useNavigate()
  const location = useLocation()
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [location.key])

  function play(event: MouseEvent<HTMLElement>, revealOnly = false) {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const home = document.getElementById('home')
    const events = document.getElementById('departments')
    if (!home || !events) return
    event.preventDefault()
    active.current?.abort()

    const from = scrollY
    const track = home.offsetHeight - home.firstElementChild!.clientHeight
    // Align the two legs on a whole scroll pixel. Fractional scroll offsets
    // otherwise start a tiny zoom on the final frame of Reveal.
    const lift = Math.round(track * LIFT_END)
    if (revealOnly && (!getMotionEnabled() || from >= lift)) return
    const target = events.getBoundingClientRect().top + from - parseFloat(getComputedStyle(events).scrollMarginTop)
    const finish = () => {
      if (revealOnly) return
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
    const stops = [
      [lift, 1600],
      [track, 1620],
      [target, 920],
    ]
    const lastLeg = revealOnly ? 0 : stops.length - 1
    let leg = 0
    while (stops[leg][0] <= from) leg++
    const start = leg ? stops[leg - 1][0] : 0
    let elapsed = stops[leg][1] * (from - start) / (stops[leg][0] - start)
    let previous = 0
    function tick(now: number) {
      if (signal.aborted) return
      // Follow elapsed time down to ~8 fps. Bound a long stall to less
      // than a third of the fade so the overlap is still visible.
      if (previous) elapsed += Math.min(now - previous, 120)
      previous = now
      while (leg < lastLeg && elapsed >= stops[leg][1]) {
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

  return {
    explore: (event: MouseEvent<HTMLElement>) => play(event),
    reveal: (event: MouseEvent<HTMLButtonElement>) => play(event, true),
  }
}
