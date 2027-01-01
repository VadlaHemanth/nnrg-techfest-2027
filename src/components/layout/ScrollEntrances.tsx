import { useEffect, useLayoutEffect } from 'react'
import { getMotionEnabled, subscribeMotion } from '@/state/motion'

// Each meaningful block is held just below its entrance pose (`data-enter="pre"`, set by
// JS only, so SSR and no-JS stay fully visible) until the visitor actually sees it.
// Glass hosts, sticky tracks, the hero's camera and backdrop are never targets.
const TARGETS = [
  '#events-heading, .event-results > p, .event-controls, .event-search-saved',
  '[data-deck-card], .events-catalogue .event-more',
  '#how > div > div, #how ol > li',
  '#about-heading, #about-heading + p',
  '.team-mast > *, .team-caption h3, .team-stage, .team-group',
  '#faq-heading, #faq summary > span',
  '#arrive-heading, #arrive address, #arrive address + p',
  'main h1:not(#campus-title)',
  'main > .nnrg-glass-panel :is(h1, dl, p), main > section[aria-label] .nnrg-glass-panel h3',
  'footer > div > div:first-child > div, footer > div > div:last-child',
].join(', ')

const EASE = 'cubic-bezier(.22,.8,.24,1)'
const STEP = 70
const MAX_DELAY = 350

function pose(el: Element) {
  if (el.matches('[data-deck-card]')) return { y: 38, scale: 0.975, ms: 860 }
  if (el.matches('h1, h2, #about-heading, #events-heading')) return { y: 28, scale: 1, ms: 780 }
  return { y: 22, scale: 1, ms: 700 }
}

function byPosition(a: Element, b: Element) {
  const x = a.getBoundingClientRect()
  const y = b.getBoundingClientRect()
  return x.top - y.top || x.left - y.left
}

// The route Suspense boundary commits this with the page, including lazy routes.
export function ScrollEntrances({ path }: { path: string }) {
  // Hide before paint on route changes so nothing flashes before its entrance.
  useLayoutEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !Element.prototype.animate) return
    if (!getMotionEnabled()) return
    const root = document.documentElement
    const hidden = new Set<HTMLElement>()
    const waiting = new Set<HTMLElement>()
    const active = new Set<Animation>()
    let seen = new WeakSet<Element>()
    let fast = false
    let lastY = window.scrollY
    let lastT = performance.now()
    let idle = 0
    let release = 0
    let first = true
    // The first document may show a curtain or land on a hash; later mounts are navigations.
    const animateVisible = () => !first || root.hasAttribute('data-campus-loading') || !!location.hash

    function show(el: HTMLElement, index: number) {
      hidden.delete(el)
      waiting.delete(el)
      observer.unobserve(el)
      el.removeAttribute('data-enter')
      const { y, scale, ms } = pose(el)
      const animation = el.animate([
        { opacity: 0, transform: `translate3d(0, ${y}px, 0) scale(${scale})` },
        { opacity: 1, transform: 'none' },
      ], { duration: ms, easing: EASE, delay: Math.min(index * STEP, MAX_DELAY), fill: 'backwards' })
      active.add(animation)
      animation.onfinish = animation.oncancel = () => active.delete(animation)
    }

    function showNow(el: HTMLElement) {
      hidden.delete(el)
      waiting.delete(el)
      observer.unobserve(el)
      el.removeAttribute('data-enter')
    }

    function inView(el: Element) {
      const r = el.getBoundingClientRect()
      return r.bottom > 8 && r.top < window.innerHeight - 8
    }

    function flush() {
      if (root.hasAttribute('data-campus-loading')) return
      const ready = [...waiting].filter(inView).sort(byPosition)
      ready.forEach((el, i) => show(el, i))
    }

    const observer = new IntersectionObserver(entries => {
      const batch: HTMLElement[] = []
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !hidden.has(target as HTMLElement)) continue
        batch.push(target as HTMLElement)
      }
      if (!batch.length) return
      // Hold a reveal while the curtain is up or the page is being thrown about.
      if (fast || root.hasAttribute('data-campus-loading')) {
        batch.forEach(el => waiting.add(el))
        return
      }
      batch.sort(byPosition).forEach((el, i) => show(el, i))
    }, { rootMargin: '0px 0px -7% 0px' })

    function consider(el: HTMLElement, late: boolean) {
      if (seen.has(el)) return
      seen.add(el)
      const r = el.getBoundingClientRect()
      if (!r.width && !r.height) return
      if (r.bottom < 0) return
      const below = r.top >= window.innerHeight * 0.93
      if (!below && !(late || animateVisible())) return
      el.dataset.enter = 'pre'
      hidden.add(el)
      observer.observe(el)
    }

    function scan(node: ParentNode, late: boolean) {
      const list: Element[] = []
      if (node instanceof Element && node.matches(TARGETS)) list.push(node)
      node.querySelectorAll(TARGETS).forEach(el => list.push(el))
      for (const el of list) {
        // Show more is glass; move the wrapper that holds it.
        const target = el.matches('.event-more') ? el.parentElement : el
        if (target instanceof HTMLElement) consider(target, late)
      }
    }

    function onScroll() {
      const now = performance.now()
      const dy = Math.abs(window.scrollY - lastY)
      const dt = Math.max(now - lastT, 1)
      const was = fast
      fast = dy / dt > 1.6 || dy > window.innerHeight * 0.6
      if (was && !fast) flush()
      lastY = window.scrollY
      lastT = now
      window.clearTimeout(idle)
      idle = window.setTimeout(() => { fast = false; flush() }, 110)
    }

    function onReady() {
      window.clearTimeout(release)
      release = window.setTimeout(flush, 160)
    }

    const late = new MutationObserver(records => {
      for (const record of records) {
        record.addedNodes.forEach(node => { if (node instanceof Element) scan(node, true) })
      }
    })

    function stop() {
      active.forEach(animation => animation.cancel())
      hidden.forEach(el => el.removeAttribute('data-enter'))
      hidden.clear()
      waiting.clear()
    }

    const onFocus = (event: FocusEvent) => {
      const el = (event.target as Element).closest<HTMLElement>('[data-enter]')
      if (el) showNow(el)
    }
    const unsubscribe = subscribeMotion(() => { if (!getMotionEnabled()) stop() })

    scan(document, false)
    first = false
    const app = document.getElementById('root')
    if (app) late.observe(app, { childList: true, subtree: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('campus:ready', onReady)
    document.addEventListener('focusin', onFocus)
    return () => {
      window.clearTimeout(idle)
      window.clearTimeout(release)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('campus:ready', onReady)
      document.removeEventListener('focusin', onFocus)
      late.disconnect()
      observer.disconnect()
      unsubscribe()
      stop()
      seen = new WeakSet()
    }
  }, [path])

  // Print and find-in-page must never meet a hidden block.
  useEffect(() => {
    const reveal = () => document.querySelectorAll('[data-enter]').forEach(el => el.removeAttribute('data-enter'))
    window.addEventListener('beforeprint', reveal)
    return () => window.removeEventListener('beforeprint', reveal)
  }, [])

  return null
}
