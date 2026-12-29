import { useState } from 'react'
import { posterUrl } from '@/data/events'
import type { FestEvent } from '@/data/types'
import { DEPARTMENT_BY_ID } from '@/data/departments'

/** Fixed dimensions keep every grid slot in place even if neither copy loads. */
export function EventPoster({ event, eager = false }: { event: FestEvent; eager?: boolean }) {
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
  return (
    <img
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
}
