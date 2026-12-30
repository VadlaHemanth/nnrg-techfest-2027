import { useEffect, useState, type RefObject } from 'react'
import { useGlassActive } from '@/lib/glassReady'

// One pair of real lenses for the reading position, never two contexts per card.
// The links themselves stay mounted when the active card or surface changes.
export function useCardGlass(root: RefObject<HTMLElement | null>, first: string) {
  const enabled = useGlassActive()
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const deck = root.current
    if (!enabled || !deck || !('IntersectionObserver' in window)) return
    const visible = new Set<HTMLElement>()
    let timer = 0
    let frame = 0
    let chosen: string | null = null
    function select() {
      let best = Infinity
      let id: string | null = null
      for (const actions of visible) {
        const card = actions.closest<HTMLElement>('[data-deck-card]')
        if (!card || !deck) continue
        const stacked = deck.dataset.stack === 'true'
        if (stacked ? card.dataset.deckCard !== first : card.dataset.dealt === 'false') continue
        const box = actions.getBoundingClientRect()
        if (box.top < 68 || box.bottom > innerHeight) continue
        const distance =
          Math.abs(box.y - innerHeight * 0.68) + Math.abs(box.x + box.width / 2 - innerWidth / 2) * 0.25
        if (distance < best) {
          id = card.dataset.deckCard ?? null
          best = distance
        }
      }
      chosen = id
      setActive(id)
    }
    const schedule = () => {
      window.clearTimeout(timer)
      if (!chosen && visible.size) {
        if (!frame) {
          frame = requestAnimationFrame(() => {
            frame = 0
            select()
          })
        }
        return
      }
      timer = window.setTimeout(select, 140)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement
          if (entry.isIntersecting) visible.add(el)
          else visible.delete(el)
        }
        schedule()
      },
      { threshold: [0, 1] },
    )
    deck.querySelectorAll('.event-actions').forEach((el) => observer.observe(el))
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [root, first, enabled])

  return enabled ? active : null
}
