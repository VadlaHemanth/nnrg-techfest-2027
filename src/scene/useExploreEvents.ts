import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'
import { SCENE_BANDS } from './sceneStore'

// Drive the native scroll position. The same ScrollTrigger still owns the whole camera.
export function useExploreEvents(camera: RefObject<boolean>, loadEntrance: () => void, failed: boolean) {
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
    loadEntrance()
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

    const top = section.getBoundingClientRect().top + scrollY
    const target =
      events.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(events).scrollMarginTop)
    const hold = (SCENE_BANDS.riseEnd + SCENE_BANDS.holdEnd) / 2
    const stages = [
      { to: top + track * hold, ms: 1750, rest: 560 },
      { to: top + track * 0.815, ms: 2230, rest: 180 },
      { to: target, ms: 1800, rest: 0 },
    ].filter((step) => step.to > scrollY + 1)
    let from = scrollY
    let elapsed = 0
    let previous = 0
    const started = performance.now()
    function tick(now: number) {
      if (signal.aborted) return
      const step = stages[0]
      if (!step || now - started > 13000) {
        cancel()
        navigate('/#departments')
        const heading = document.getElementById('events-heading')
        heading?.setAttribute('tabindex', '-1')
        heading?.focus({ preventScroll: true })
        return
      }
      if (camera.current) {
        if (previous) elapsed += Math.min(now - previous, 48)
        const t = Math.min(1, elapsed / step.ms)
        const progress = (1 - Math.cos(Math.PI * t)) / 2
        window.scrollTo({ top: from + (step.to - from) * progress, behavior: 'instant' })
        if (elapsed >= step.ms + step.rest) {
          stages.shift()
          from = step.to
          elapsed = 0
        }
      }
      previous = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
}
