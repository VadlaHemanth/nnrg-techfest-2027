import { useEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

export const LIFT_END = 0.42

// Accelerate into a steady scroll, then brake near the destination. The same
// velocity carries the title lift, camera push and Events entrance.
function travelProgress(t: number) {
  const ramp = 0.14
  const area = ramp / 2
  if (t < ramp) return t * t / (2 * ramp * (1 - ramp))
  if (t > 1 - ramp) return 1 - (1 - t) ** 2 / (2 * ramp * (1 - ramp))
  return (t - area) / (1 - ramp)
}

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
    const anchor = events.getBoundingClientRect().top + from - (parseFloat(getComputedStyle(events).scrollMarginTop) || 0)
    const target = revealOnly ? lift : anchor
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

    const distance = target - from
    const duration = Math.max(180, (revealOnly ? 540 : 1450) * distance / target)
    let elapsed = 0
    let previous = 0
    function tick(now: number) {
      if (signal.aborted) return
      // Limit the distance of the next step after a dropped frame.
      if (previous) elapsed += Math.min(now - previous, 50)
      previous = now
      const t = Math.min(1, elapsed / duration)
      window.scrollTo({ top: from + distance * travelProgress(t), behavior: 'instant' })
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
