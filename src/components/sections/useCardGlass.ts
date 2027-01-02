import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { loadGlassDialog } from '@/components/ui/Dialog'
import { glassModule, useGlassActive } from '@/lib/glassReady'

const useDialogCode = glassModule(loadGlassDialog)

// Every ticket gets its own Details and Register lenses. They all share the
// one engine context, which skips views that are off screen.
// - Behind the startup curtain every rendered ticket mounts its pair, so the
//   curtain waits until all of the first tickets are drawn and warm.
// - Afterwards a ticket gains lenses within one viewport of the screen and
//   keeps them until it is two viewports away, so the count follows what the
//   visitor can reach without churning on small scrolls.
const NEAR = '100% 0px'
const FAR = '200% 0px'

const loading = () => document.documentElement.hasAttribute('data-campus-loading')
function watchCurtain(change: () => void) {
  const curtain = new MutationObserver(change)
  curtain.observe(document.documentElement, { attributes: true, attributeFilter: ['data-campus-loading'] })
  return () => curtain.disconnect()
}

export function useCardGlass(root: RefObject<HTMLElement | null>, deckKey: string) {
  const enabled = useGlassActive()
  useDialogCode(enabled)
  const opening = useSyncExternalStore(watchCurtain, loading, () => true)
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    const deck = root.current
    if (!enabled || !deck || !('IntersectionObserver' in window)) return
    const cards = [...deck.querySelectorAll<HTMLElement>('[data-deck-card]')]
    // The tickets warmed behind the curtain keep their lenses when it lifts.
    const lifted = loading() ? watchCurtain(() => {
      if (loading()) return
      lifted?.()
      setShown((previous) => {
        const next = new Set(previous)
        for (const card of cards) if (card.dataset.deckCard) next.add(card.dataset.deckCard)
        return next
      })
    }) : null
    const update = (id: string | undefined, add: boolean) => (previous: ReadonlySet<string>) => {
      if (!id || previous.has(id) === add) return previous
      const next = new Set(previous)
      if (add) next.add(id)
      else next.delete(id)
      return next
    }
    const near = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setShown(update((entry.target as HTMLElement).dataset.deckCard, true))
      }
    }, { rootMargin: NEAR })
    const far = new IntersectionObserver((entries) => {
      // Never drop lenses before the curtain has let the visitor in.
      if (loading()) return
      for (const entry of entries) {
        if (!entry.isIntersecting) setShown(update((entry.target as HTMLElement).dataset.deckCard, false))
      }
    }, { rootMargin: FAR })
    for (const card of cards) {
      near.observe(card)
      far.observe(card)
    }
    return () => {
      lifted?.()
      near.disconnect()
      far.disconnect()
    }
  }, [root, deckKey, enabled, opening])

  if (!enabled) return EMPTY
  // Behind the curtain every rendered ticket has lenses.
  return opening ? new Set(deckKey.split(',').filter(Boolean)) : shown
}

const EMPTY: ReadonlySet<string> = new Set()
