import { useEffect, useState, type RefObject } from 'react'

/** Start optional downloads once, a little before the section comes into view. */
export function useNearViewport(ref: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const section = ref.current
    if (!section || typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      setNear(true)
    }, { rootMargin: '700px 0px' })
    observer.observe(section)
    return () => observer.disconnect()
  }, [ref])
  return near
}
