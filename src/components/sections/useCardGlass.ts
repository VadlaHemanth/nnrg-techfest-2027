import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { loadGlassDialog } from '@/components/ui/Dialog'
import { glassModule, useGlassActive } from '@/lib/glassReady'

const useDialogCode = glassModule(loadGlassDialog)

// Give every ticket near the screen its own Details and Register lenses.
// All lenses share the one engine context, and it skips views that are
// off screen, so the cost follows what the visitor can see. Cards far from
// the viewport drop their lenses and show the CSS pill until they return.
const NEAR = '100% 0px'

// The startup curtain waits for every mounted lens to draw. Keep that work
// as it was, one pair, and give the other tickets theirs once it lifts.
const loading = () => document.documentElement.hasAttribute('data-campus-loading')
function watchCurtain(change: () => void) {
  const curtain = new MutationObserver(change)
  curtain.observe(document.documentElement, { attributes: true, attributeFilter: ['data-campus-loading'] })
  return () => curtain.disconnect()
}

export function useCardGlass(root: RefObject<HTMLElement | null>, deckKey: string) {
  const enabled = useGlassActive()
  useDialogCode(enabled)
  const [near, setNear] = useState<ReadonlySet<string>>(() => new Set())
  const opening = useSyncExternalStore(watchCurtain, loading, () => true)
  const first = deckKey.split(',', 1)[0] || null

  useEffect(() => {
    const deck = root.current
    if (!enabled || opening || !deck || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        setNear((previous) => {
          let next: Set<string> | null = null
          for (const entry of entries) {
            const id = (entry.target as HTMLElement).dataset.deckCard
            if (!id || entry.isIntersecting === previous.has(id)) continue
            next ??= new Set(previous)
            if (entry.isIntersecting) next.add(id)
            else next.delete(id)
          }
          return next ?? previous
        })
      },
      { rootMargin: NEAR },
    )
    deck.querySelectorAll('[data-deck-card]').forEach((card) => observer.observe(card))
    return () => observer.disconnect()
  }, [root, deckKey, enabled, opening])

  if (!enabled) return EMPTY
  if (opening) return first ? new Set([first]) : EMPTY
  return near
}

const EMPTY: ReadonlySet<string> = new Set()
