import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

// Drive the native scroll position in one continuous glide so the same ScrollTrigger owns the camera.
export function useExploreEvents(camera: RefObject<boolean>, failed: boolean) {
  const navigate = useNavigate()
  const location = useLocation()
  const active = useRef<AbortController | null>(null)

  useEffect(() => {
    if (failed && active.current) {
      active.current.abort()
      navigate('/#departments')
    }
  }, [failed, navigate])
  useEffect(() => () => active.current?.abort(), [location.key])

  return (event: MouseEvent<HTMLElement>) => {
    if (
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      failed ||
      !getMotionEnabled()
    )
      return
    const section = document.getElementById('home')
    const events = document.getElementById('departments')
    if (!section || !events) return
    const track = section.offsetHeight - (section.firstElementChild?.clientHeight ?? innerHeight)
    if (track <= 0) return
    event.preventDefault()
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    const cancel = () => controller.abort()
    for (const type of [
      'wheel',
      'touchstart',
      'pointerdown',
      'keydown',
      'popstate',
      'hashchange',
      'pagehide',
    ]) {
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

    const target =
      events.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(events).scrollMarginTop)
    const from = scrollY
    const distance = target - from
    if (distance <= 1) {
      cancel()
      navigate('/#departments')
      const heading = document.getElementById('events-heading')
      heading?.setAttribute('tabindex', '-1')
      heading?.focus({ preventScroll: true })
      return
    }

    // One unbroken smooth glide (zero mid-zoom pauses), scaled gently to remaining track.
    const duration = Math.max(1200, Math.min(3400, (distance / Math.max(1, track)) * 3400))
    let elapsed = 0
    let previous = 0
    const started = performance.now()
    function tick(now: number) {
      if (signal.aborted) return
      if (elapsed >= duration || now - started > 10000) {
        window.scrollTo({ top: target, behavior: 'instant' })
        cancel()
        navigate('/#departments')
        const heading = document.getElementById('events-heading')
        heading?.setAttribute('tabindex', '-1')
        heading?.focus({ preventScroll: true })
        return
      }
      if (camera.current) {
        if (previous) elapsed += Math.min(now - previous, 48)
        const t = Math.min(1, elapsed / duration)
        const ease = (1 - Math.cos(Math.PI * t)) / 2
        window.scrollTo({ top: from + distance * ease, behavior: 'instant' })
      }
      previous = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
}
