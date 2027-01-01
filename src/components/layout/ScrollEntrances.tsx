import { useLayoutEffect } from 'react'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

// One target per visual. Keep the camera, chapter zoom, tab indicators and
// spotlight effects on their own elements, and move complete cards together.
const TARGETS = [
  '#events-heading, .event-results > p, .event-tabs-slot, .event-search-saved',
  '.event-filter-actions:not(:empty), .deck-title:not(.sr-only), [data-deck-card]',
  '.event-deck > div:last-child, .events-catalogue > .event-results + div:not(.event-deck)',
  '#how > div > div:first-child > *, #how ol > li, #how ol + div',
  '.nnrg-about-photo, #about > div:last-child > div:first-child > *, #about > div:last-child > div:last-child',
  '.team-mast > *, .team-inner > .tab-rail, .team-caption, .team-stage, .team-group h4, [data-team-card]',
  '#faq > div > div:first-child > *, #faq details, #faq [data-glass-accordion-item]',
  '#arrive > div > div:first-child, #arrive > div > div:last-child > *',
  'main > :is(a, h1, p), main > .nnrg-glass-panel :is(.aspect-video, h1, h2, dl, p, a[href^="/departments/"])',
  'main > .nnrg-glass-panel :is(p + div, .aspect-video + div > div:last-child)',
  'footer > div > div:first-child > div, footer > div > div:last-child',
].join(', ')

function pose(el: Element) {
  if (el.matches('header .safe-top > *')) return { y: -24, ms: 760 }
  if (el.matches('.campus-actions > *')) return { y: 32, ms: 820 }
  if (el.matches('[data-deck-card], .team-stage, .aspect-video')) return { y: 38, ms: 860 }
  if (el.matches('h1, h2')) return { y: 28, ms: 780 }
  return { y: 22, ms: 700 }
}

// This boundary commits with the page, including lazy routes. Hash jumps and
// modal details keep the same observer and never replay content already read.
export function ScrollEntrances({ path }: { path: string }) {
  useLayoutEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !Element.prototype.animate || !Element.prototype.getAnimations) return
    const root = document.documentElement
    const easing = getComputedStyle(root).getPropertyValue('--ease-out').trim()
    const pending = new Set<HTMLElement>()
    const active = new Map<HTMLElement, Animation>()
    const seen = new WeakSet<HTMLElement>()
    const shownCards = new Set<string>()
    const loader = document.getElementById('campus-loader')
    const loading = () => root.hasAttribute('data-campus-loading')
    // A lazy route can commit after the flag clears, during the curtain fade.
    let opening = loading() || (loader && getComputedStyle(loader).visibility === 'visible')

    function reveal(el: HTMLElement) {
      pending.delete(el)
      observer.unobserve(el)
      el.removeAttribute('data-enter')
      active.get(el)?.cancel()
      if (el.isConnected && el.dataset.deckCard) shownCards.add(el.dataset.deckCard)
    }

    function play(el: HTMLElement, delay: number) {
      reveal(el)
      if (!getMotionEnabled() || document.hidden || el.matches(':focus-within')) return
      const { y, ms } = pose(el)
      // The photo already zooms between chapters via transform. Translate
      // independently so the zoom and the reserved picture box never change.
      const from = el.matches('.nnrg-about-photo')
        ? { opacity: 0, translate: `0 ${y}px` }
        : { opacity: 0, transform: `translate3d(0, ${y}px, 0)` }
      // The implicit end frame restores the current hover/hero pose.
      const animation = el.animate([from, {}], { duration: ms, easing, delay, fill: 'backwards' })
      active.set(el, animation)
      animation.onfinish = animation.oncancel = () => active.delete(el)
    }

    const observer = new IntersectionObserver(entries => {
      // Use the observer's layout snapshot. Reading boxes during a sort forces
      // layout of deferred sections and can disturb scroll restoration.
      const batch = entries.filter(entry => entry.isIntersecting && pending.has(entry.target as HTMLElement))
      batch.sort((a, b) => {
        const x = a.boundingClientRect
        const y = b.boundingClientRect
        // Differently sized controls share a row. Start with the logo even
        // when a taller menu button extends a few pixels above it.
        if (a.target.parentElement === b.target.parentElement && a.target.parentElement?.matches('.safe-top')) {
          return x.left - y.left
        }
        return x.top - y.top || x.left - y.left
      })
      let delay = 0
      for (const { target } of batch) {
        play(target as HTMLElement, delay)
        delay = Math.min(480, delay + (delay < 280 ? 70 : 40))
      }
    }, { rootMargin: '0px 0px -16px' })

    function track(el: HTMLElement) {
      if (seen.has(el) || (el.dataset.deckCard && shownCards.has(el.dataset.deckCard))) return
      seen.add(el)
      if (el.matches(':focus-within')) {
        reveal(el)
        return
      }
      pending.add(el)
      if (getMotionEnabled()) el.dataset.enter = 'pre'
      if (!opening) observer.observe(el)
    }

    function scan(node: HTMLElement) {
      if (node.matches(TARGETS)) track(node)
      node.querySelectorAll<HTMLElement>(TARGETS).forEach(track)
    }

    // Filters remount the deck. Show more, the Team directory and the two
    // accordion renderers can also insert targets after the initial scan.
    const changes = new MutationObserver(records => {
      if (records.some(record => record.removedNodes.length)) {
        for (const el of pending) if (!el.isConnected) reveal(el)
      }
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement && node.isConnected) scan(node)
        }
      }
    })
    scan(document.body)
    document.querySelectorAll('.events-catalogue, .team-inner, #faq').forEach(section => {
      changes.observe(section, { childList: true, subtree: true })
    })

    // Loading ends when the curtain starts fading. Wait for the fade itself,
    // including the timeout fallback, before spending any of the entrance.
    const curtain = new MutationObserver(release)
    function release() {
      if (loading()) return
      curtain.disconnect()
      document.querySelectorAll<HTMLElement>('header .safe-top > *, .campus-actions > *').forEach(track)
      const transitions = loader?.getAnimations() ?? []
      void Promise.allSettled(transitions.map(a => a.finished)).then(() => {
        opening = false
        pending.forEach(el => observer.observe(el))
      })
    }
    if (loading()) curtain.observe(root, { attributes: true, attributeFilter: ['data-campus-loading'] })
    else if (opening) release()

    // A press focuses its button. Finishing the entrance then would move the
    // card between pointerdown and pointerup, and the click would miss. Hold
    // a moving target still under the pointer and finish it after the click.
    const held = new Set<HTMLElement>()
    function onPress(event: PointerEvent) {
      if (!(event.target instanceof Element)) return
      for (const [target, animation] of active) {
        if (target.contains(event.target)) {
          animation.pause()
          held.add(target)
        }
      }
    }
    function onRelease() {
      if (!held.size) return
      window.setTimeout(() => {
        held.forEach(reveal)
        held.clear()
      })
    }
    function onFocus(event: FocusEvent) {
      if (!(event.target instanceof Element)) return
      const el = event.target.closest<HTMLElement>('[data-enter]')
      if (el) reveal(el)
      for (const target of active.keys()) {
        if (target.contains(event.target) && !held.has(target)) reveal(target)
      }
    }
    function cancel() {
      active.forEach(animation => animation.cancel())
    }
    const unsubscribe = subscribeMotion(() => {
      const on = getMotionEnabled()
      if (!on) cancel()
      pending.forEach(el => {
        if (on) el.dataset.enter = 'pre'
        else el.removeAttribute('data-enter')
      })
    })
    document.addEventListener('focusin', onFocus)
    document.addEventListener('pointerdown', onPress, true)
    window.addEventListener('pointerup', onRelease, true)
    window.addEventListener('pointercancel', onRelease, true)
    window.addEventListener('beforeprint', cancel)
    return () => {
      unsubscribe()
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('pointerdown', onPress, true)
      window.removeEventListener('pointerup', onRelease, true)
      window.removeEventListener('pointercancel', onRelease, true)
      held.clear()
      window.removeEventListener('beforeprint', cancel)
      curtain.disconnect()
      changes.disconnect()
      observer.disconnect()
      cancel()
      pending.forEach(el => el.removeAttribute('data-enter'))
      pending.clear()
    }
  }, [path])

  return null
}
