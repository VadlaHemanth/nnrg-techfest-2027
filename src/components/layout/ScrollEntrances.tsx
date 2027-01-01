import { useEffect } from 'react'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

// Only move copy and self-contained groups. Leave glass hosts, sticky tracks,
// controls and the hero's camera and backdrop out of the animation.
const targets = [
  '#events-heading, .event-results > p',
  '#how > div > div, #how ol > li',
  '#about-heading, #about-heading + p',
  '.team-mast > *, .team-caption h3, .team-stage, .team-group',
  '#faq-heading, #faq summary > span',
  '#arrive-heading, #arrive address, #arrive address + p',
  'main > .nnrg-glass-panel :is(h1, dl, p), main > section[aria-label] .nnrg-glass-panel h3',
  'footer > div > div:first-child > div, footer > div > div:last-child',
].join(', ')

// Filters replace the list and Show more appends rows. Watch only the child
// lists involved, never the hero or changes inside glass surfaces.
function watchCards(observer: IntersectionObserver) {
  const catalogue = document.querySelector('.events-catalogue')
  if (!catalogue) return
  let previous = new Set<Element>()
  const cards = new MutationObserver(sync)
  function sync() {
    const list = catalogue?.querySelector('#event-list')
    const rows = new Set(list?.querySelectorAll('[data-deck-card]'))
    previous.forEach(card => { if (!rows.has(card)) observer.unobserve(card) })
    rows.forEach(card => { if (!previous.has(card)) observer.observe(card) })
    previous = rows
    if (list) cards.observe(list, { childList: true })
  }
  cards.observe(catalogue, { childList: true })
  sync()
  return cards
}

// The route Suspense boundary commits this with the page, including lazy routes.
export function ScrollEntrances({ path }: { path: string }) {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !Element.prototype.animate) return
    const pending = new WeakSet<Element>()
    const active = new Set<Animation>()

    function enter(element: Element, delay: number) {
      const animation = element.animate([
        { opacity: 0.18, transform: 'translate3d(0, 16px, 0)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 480, easing: 'cubic-bezier(.2,.78,.24,1)', delay, fill: 'backwards' })
      active.add(animation)
      animation.onfinish = animation.oncancel = () => active.delete(animation)
    }

    const observer = new IntersectionObserver(entries => {
      let delay = 0
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (!isIntersecting) {
          pending.add(target)
          continue
        }
        observer.unobserve(target)
        // Never hide SSR, the initial viewport or a restored reading position.
        // Consume visits even with Motion Off so turning it on won't replay them.
        if (!pending.has(target) || boundingClientRect.top < 0 || !getMotionEnabled() ||
            target.matches(':focus-within') || document.hidden) continue
        if (target.hasAttribute('data-deck-card')) {
          target.querySelectorAll('.event-byline, h4, .event-facts').forEach((copy, i) => {
            enter(copy, delay + i * 32)
          })
        } else {
          enter(target, delay)
        }
        delay = Math.min(delay + 42, 126)
      }
    }, { rootMargin: '0px 0px 24px' })

    document.querySelectorAll(targets).forEach(el => observer.observe(el))
    const cards = watchCards(observer)
    const stop = () => active.forEach(animation => animation.cancel())
    const unsubscribe = subscribeMotion(stop)
    document.addEventListener('focusin', stop)
    return () => {
      observer.disconnect()
      cards?.disconnect()
      unsubscribe()
      document.removeEventListener('focusin', stop)
      stop()
    }
  }, [path])

  return null
}
