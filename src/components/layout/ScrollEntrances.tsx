import { useLayoutEffect } from 'react'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

// One target per visual. Keep the camera, chapter zoom, tab indicators and
// spotlight effects on their own elements, and move complete cards together.
const COPYRIGHT = 'footer > div > div:last-child'
const OPENING = 'header .safe-top > *, .campus-actions'
const FILTER_ACTIONS = '.event-filter-actions:not(:empty)'
const TARGETS = [
  '#events-heading, .event-results > p, .event-tabs-slot, .event-search-saved',
  FILTER_ACTIONS, '.deck-title:not(.sr-only), [data-deck-card]',
  '.event-deck > div:last-child, .events-catalogue > .event-results + div:not(.event-deck)',
  '#how > div > div:first-child > *, #how ol > li, #how ol + div',
  '.nnrg-about-photo, #about > div:last-child > div:first-child > *, #about > div:last-child > div:last-child',
  '.team-mast > *, .team-inner > .tab-rail, .team-caption, .team-stage, .team-group h4, [data-team-card]',
  '#faq > div > div:first-child > *, #faq details, #faq [data-glass-accordion-item]',
  '#arrive > div > div:first-child, #arrive > div > div:last-child > *',
  'main > :is(a, h1, p), main > .nnrg-glass-panel :is(.aspect-video, h1, h2, dl, p, a[href^="/departments/"])',
  'main > .nnrg-glass-panel :is(p + div, .aspect-video + div > div:last-child)',
  'footer > div > div:first-child > div', COPYRIGHT,
].join(', ')

function pose(el: Element) {
  if (el.matches('header .safe-top > *')) return { y: -24, ms: 760 }
  // The stacked hero actions sit 4 px apart. Rise as one group, less than
  // half a control's height, so a tap never reaches the neighbour and each
  // control keeps covering its resting centre throughout.
  if (el.matches('.campus-actions')) return { y: 16, ms: 820 }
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
    const held = new Set<HTMLElement>()
    let pressed: Element | null = null
    const loader = document.getElementById('campus-loader')
    const loading = () => root.hasAttribute('data-campus-loading')
    // A lazy route can commit after the flag clears, during the curtain fade.
    let opening = loading() || (loader && getComputedStyle(loader).visibility === 'visible')

    function reveal(el: HTMLElement) {
      pending.delete(el)
      edges.unobserve(el)
      content.unobserve(el)
      el.removeAttribute('data-enter')
      el.removeAttribute('data-enter-held')
      held.delete(el)
      active.get(el)?.cancel()
      if (el.isConnected && el.dataset.deckCard) shownCards.add(el.dataset.deckCard)
    }

    function play(el: HTMLElement, delay: number) {
      reveal(el)
      // A target already under a press rests in place, so the press lands.
      if (!getMotionEnabled() || document.hidden || el.matches(':focus-within') ||
        (pressed && el.contains(pressed))) return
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

    function intersect(entries: IntersectionObserverEntry[], source: IntersectionObserver) {
      if (source !== content && source !== edges) return
      // Use the observer's layout snapshot. Reading boxes during a sort forces
      // layout of deferred sections and can disturb scroll restoration.
      const batch = entries.filter(entry => entry.isIntersecting && entry.intersectionRatio > 0 &&
        pending.has(entry.target as HTMLElement) &&
        (!entry.target.matches(COPYRIGHT) || entry.intersectionRatio >= 0.5))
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
    }

    // The fixed header and stacked hero keep their after-curtain stagger.
    // The copyright has only the footer padding below it at maximum scroll.
    const edges = new IntersectionObserver(intersect, {
      rootMargin: '0px 0px -16px', threshold: [0.001, 0.5],
    })
    // Percentage root margins resolve against width, so use height in pixels
    // for a consistent distance on phones, landscape and wide screens.
    const inset = () => Math.min(112, Math.round(window.innerHeight * 0.12))
    let bottom = inset()
    const observeContent = () => new IntersectionObserver(intersect, {
      rootMargin: `0px 0px -${bottom}px`, threshold: 0.001,
    })
    let content = observeContent()
    function observerFor(el: HTMLElement) {
      return el.matches(`${OPENING}, ${COPYRIGHT}`) ? edges : content
    }
    function resize() {
      const next = inset()
      // Ignore small toolbar movements. Rotation and substantial resizes can
      // move the line far enough to expose content on a short viewport.
      if (Math.abs(next - bottom) < 12) return
      bottom = next
      content.disconnect()
      content = observeContent()
      if (!opening) {
        pending.forEach(el => {
          if (observerFor(el) === content) content.observe(el)
        })
      }
    }
    window.addEventListener('resize', resize)

    function track(el: HTMLElement) {
      if (seen.has(el) || (el.dataset.deckCard && shownCards.has(el.dataset.deckCard))) return
      seen.add(el)
      if (el.matches(':focus-within')) {
        reveal(el)
        return
      }
      pending.add(el)
      if (getMotionEnabled()) el.dataset.enter = 'pre'
      if (!opening) observerFor(el).observe(el)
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
        // A filter adds actions to an existing, previously empty container.
        const parent = record.target
        if (parent instanceof HTMLElement && parent.isConnected && parent.matches(FILTER_ACTIONS)) track(parent)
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
    // The ring reaches the header about halfway through its run (SWEEP.run:
    // 1700 ms). Start the entrances as it crosses the page, or as it ends,
    // so none of them plays out under the old picture.
    function revealed() {
      return new Promise<void>(resolve => {
        const over = () => !root.hasAttribute('data-sweep') && !root.hasAttribute('data-campus-radial')
        if (over()) return resolve()
        const watch = new MutationObserver(() => { if (over()) done() })
        const half = window.setTimeout(() => done(), 850)
        const done = () => {
          watch.disconnect()
          window.clearTimeout(half)
          resolve()
        }
        watch.observe(root, { attributes: true, attributeFilter: ['data-sweep', 'data-campus-radial'] })
      })
    }

    function release() {
      if (loading()) return
      curtain.disconnect()
      // A late start can find the curtain already fading over the prerendered
      // header and hero. Those controls were seen, so hiding them for an
      // entrance would flicker. They stay at rest instead. A sweep or a ring
      // still covers them as the curtain leaves.
      const wiped = 'campusSwept' in root.dataset || 'campusRadial' in root.dataset
      if (wiped || !loader || Number(getComputedStyle(loader).opacity) > 0.95) {
        document.querySelectorAll<HTMLElement>(OPENING).forEach(track)
      }
      const transitions = loader?.getAnimations() ?? []
      void Promise.allSettled([...transitions.map(a => a.finished), wiped && revealed()]).then(() => {
        opening = false
        pending.forEach(el => observerFor(el).observe(el))
      })
    }
    if (loading()) curtain.observe(root, { attributes: true, attributeFilter: ['data-campus-loading'] })
    else if (opening) release()

    // A press focuses its button. Finishing the entrance then would move the
    // card between pointerdown and pointerup, and the click would miss. Hold
    // a moving target still and fully visible under the pointer, even in its
    // stagger delay, and finish it after the click.
    function onPress(event: PointerEvent) {
      if (!(event.target instanceof Element)) return
      pressed = event.target
      for (const [target, animation] of active) {
        if (target.contains(event.target)) {
          animation.pause()
          target.dataset.enterHeld = ''
          held.add(target)
        }
      }
    }
    function onRelease() {
      window.setTimeout(() => {
        pressed = null
        held.forEach(reveal)
      })
    }
    // A release outside the window, a switch to another app or a lost
    // capture never sends pointerup here. Finish the held targets then.
    function onLeave(event: Event) {
      if (event.type !== 'blur' && document.visibilityState !== 'hidden') return
      pressed = null
      held.forEach(reveal)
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
    document.addEventListener('lostpointercapture', onRelease, true)
    window.addEventListener('blur', onLeave)
    document.addEventListener('visibilitychange', onLeave)
    window.addEventListener('beforeprint', cancel)
    return () => {
      unsubscribe()
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('pointerdown', onPress, true)
      window.removeEventListener('pointerup', onRelease, true)
      window.removeEventListener('pointercancel', onRelease, true)
      document.removeEventListener('lostpointercapture', onRelease, true)
      window.removeEventListener('blur', onLeave)
      document.removeEventListener('visibilitychange', onLeave)
      held.forEach(reveal)
      window.removeEventListener('beforeprint', cancel)
      curtain.disconnect()
      changes.disconnect()
      window.removeEventListener('resize', resize)
      edges.disconnect()
      content.disconnect()
      cancel()
      pending.forEach(el => el.removeAttribute('data-enter'))
      pending.clear()
    }
  }, [path])

  return null
}
