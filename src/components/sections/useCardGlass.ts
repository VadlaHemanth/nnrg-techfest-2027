import { useEffect, useState, type RefObject } from 'react'
import { loadGlassDialog } from '@/components/ui/Dialog'
import { glassModule, useGlassActive } from '@/lib/glassReady'

const useDialogCode = glassModule(loadGlassDialog)

// One pair of real lenses for the reading position, never two contexts per card.
// After the initial draw, move it only when scrolling genuinely settles.
export function useCardGlass(root: RefObject<HTMLElement | null>, deckKey: string) {
  const enabled = useGlassActive()
  useDialogCode(enabled)
  const [active, setActive] = useState<string | null>(null)
  // Keep one pair mounted even above the deck. Its real clear and tinted
  // surfaces can then draw under the curtain before the first scroll.
  const first = deckKey.split(',', 1)[0] || null

  useEffect(() => {
    const deck = root.current
    if (!enabled || !deck || !('IntersectionObserver' in window)) return
    const visible = new Set<HTMLElement>()
    let timer = 0
    let scrolling = false
    let touching = false
    let initial = true
    const scrollEnd = 'onscrollend' in document

    function select() {
      let best = Infinity
      let id: string | null = null
      let fallbackBest = Infinity
      let fallbackId: string | null = null
      for (const actions of visible) {
        const card = actions.closest<HTMLElement>('[data-deck-card]')
        if (!card || !deck) continue
        const box = actions.getBoundingClientRect()
        const distance =
          Math.abs(box.y - innerHeight * 0.68) + Math.abs(box.x + box.width / 2 - innerWidth / 2) * 0.25
        if (box.top >= 68 && box.bottom <= innerHeight) {
          if (distance < best) {
            id = card.dataset.deckCard ?? null
            best = distance
          }
        } else if (box.bottom > 68 && box.top < innerHeight + 96) {
          if (distance < fallbackBest) {
            fallbackId = card.dataset.deckCard ?? null
            fallbackBest = distance
          }
        }
      }
      if (id || fallbackId) setActive(id ?? fallbackId)
    }

    const settle = (delay: number) => {
      window.clearTimeout(timer)
      if (!visible.size) {
        scrolling = false
        return
      }
      if (touching) return
      timer = window.setTimeout(() => {
        if (touching) return
        scrolling = false
        select()
      }, delay)
    }

    const onTouchStart = () => {
      touching = true
      window.clearTimeout(timer)
    }

    const onTouchEnd = () => {
      touching = false
      if (scrolling) settle(240)
    }

    const onScroll = () => {
      if (!visible.size || (scrollEnd && scrolling)) return
      scrolling = true
      if (scrollEnd) window.clearTimeout(timer)
      else settle(240)
    }

    const onScrollEnd = () => {
      scrolling = false
      if (!touching && visible.size) settle(240)
    }

    const onResize = () => settle(240)

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement
          if (entry.isIntersecting) visible.add(el)
          else visible.delete(el)
        }
        if (initial && !scrolling && !touching && visible.size) select()
        initial = false
      },
      { threshold: [0, 1] },
    )

    deck.querySelectorAll('.event-actions').forEach((el) => observer.observe(el))
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scrollend', onScrollEnd, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('scrollend', onScrollEnd)
      window.removeEventListener('resize', onResize)
    }
  }, [root, deckKey, enabled])

  if (!enabled) return null
  return active && deckKey.split(',').includes(active) ? active : first
}
