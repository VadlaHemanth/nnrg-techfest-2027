import { useEffect, useRef, useState } from 'react'
import { posterUrl } from '@/data/events'
import type { FestEvent } from '@/data/types'
import { DEPARTMENT_BY_ID } from '@/data/departments'

// Native lazy loading can fetch several screens of posters on a short static
// homepage. Share one closer threshold and keep the real img for no-script.
const pending = new Map<Element, () => void>()
let observer: IntersectionObserver | undefined
function watchPoster(node: HTMLImageElement, load: () => void) {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        pending.get(entry.target)?.()
        observer?.unobserve(entry.target)
        pending.delete(entry.target)
      }
    },
    { rootMargin: '360px 0px' },
  )
  pending.set(node, load)
  observer.observe(node)
  return () => {
    pending.delete(node)
    observer?.unobserve(node)
  }
}

interface PosterProps {
  event: FestEvent
  eager?: boolean
  nearOnly?: boolean
}

export function EventPoster({ event, eager = false, nearOnly = false }: PosterProps) {
  const img = useRef<HTMLImageElement>(null)
  const [ready, setReady] = useState(!nearOnly)
  useEffect(() => {
    if (!nearOnly || ready || !img.current) return
    if (!('IntersectionObserver' in window)) {
      const frame = requestAnimationFrame(() => setReady(true))
      return () => cancelAnimationFrame(frame)
    }
    return watchPoster(img.current, () => setReady(true))
  }, [nearOnly, ready])
  const [failed, setFailed] = useState('')
  const local = `/media/posters/${event.id}.webp`
  const remote = posterUrl(event.poster, 800)
  const label = `${event.name}, ${DEPARTMENT_BY_ID[event.dept].fullName} poster`
  if (failed === remote) {
    return (
      <span
        role="img"
        aria-label={label}
        className="grid aspect-video w-full place-items-center bg-[#450D20] px-4 text-center text-lg font-bold text-white"
      >
        {event.name}
      </span>
    )
  }
  const src = failed === local ? remote : local
  const photo = (
    <img
      ref={img}
      src={src}
      alt={label}
      width={800}
      height={450}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'auto' : 'low'}
      decoding={eager ? 'sync' : 'async'}
      onError={() => setFailed(src)}
      className="h-full w-full object-cover object-center"
    />
  )
  const showReal = !nearOnly || ready
  if (!nearOnly) return photo
  return (
    <picture className="block h-full w-full">
      {!showReal && (
        <source
          media="(scripting: enabled)"
          srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
        />
      )}
      {photo}
    </picture>
  )
}
