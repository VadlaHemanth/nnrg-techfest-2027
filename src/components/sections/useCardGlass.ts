import { useEffect, useState, type RefObject } from 'react'
import { useGlassActive } from '@/lib/glassReady'

// One pair of real lenses for the reading position, never two contexts per card.
// Only attach or move Liquid Glass after scrolling genuinely settles (scrollend +
// idle fallback) so touch flings never incur mid-scroll mount/unmount churn.
export function useCardGlass(root: RefObject<HTMLElement | null>, deckKey: string) {
  const enabled = useGlassActive({ deferUntilVisible: true, targetRef: root })
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const deck = root.current
    if (!enabled || !deck || !('IntersectionObserver' in window)) return
    const visible = new Set<HTMLElement>()
    let timer = 0
    let chosen: string | null = null
    let scrolling = false
    let touching = false
    let hasScrolled = false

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
      if (!id && !fallbackId && deck) {
        const firstCard = deck.querySelector<HTMLElement>('[data-deck-card]')
        const box = firstCard?.getBoundingClientRect()
        if (firstCard && box && box.bottom > 68 && box.top < innerHeight) {
          fallbackId = firstCard.dataset.deckCard ?? null
        }
      }
      chosen = id ?? fallbackId
      setActive(chosen)
    }

    const settle = (delay: number) => {
      window.clearTimeout(timer)
      if (!visible.size && !chosen) {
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
      if (!visible.size && !chosen) return
      hasScrolled = true
      scrolling = true
      settle(240)
    }

    const onScrollEnd = () => {
      scrolling = false
      settle(240)
    }

    const onResize = () => settle(240)

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement
          if (entry.isIntersecting) visible.add(el)
          else visible.delete(el)
        }
        // A changed filter can leave the previous choice outside the deck.
        if (!visible.size && !chosen) {
          setActive(null)
          scrolling = false
          return
        }
        // Stagger initial card-glass attachment slightly so header and tabs glass
        // render cleanly first without competing on cold load or refresh.
        if (!hasScrolled && !chosen && visible.size) {
          settle(280)
          return
        }
        if (!scrolling && !touching) settle(240)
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

  return enabled ? active : null
}
