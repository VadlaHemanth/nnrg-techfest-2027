const clamp = (x: number) => Math.min(1, Math.max(0, x))
function ease(x: number) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

// One short introduction, then each row deals in its own natural scroll interval.
// Measure untransformed grid coordinates only on layout changes.
export function mountDeal(root: HTMLElement) {
  const section = root.closest('section')!
  const title = root.querySelector<HTMLElement>('.deck-title')!
  const pager = root.querySelector<HTMLElement>('.deck-pager')!
  const cue = root.querySelector<HTMLElement>('.deck-cue')!
  const grid = root.querySelector<HTMLElement>('.deck-grid')!
  const cards = Array.from(grid.querySelectorAll<HTMLElement>('[data-deck-card]'))
  const header = document.querySelector('header')!
  let render = () => {}
  let raf = 0
  let disposed = false

  function measure() {
    if (disposed || !grid.offsetWidth) return
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const mobile = cols === 1
    const vh = window.innerHeight
    const headerH = header.offsetHeight
    const sectionTop = section.getBoundingClientRect().top
    const controls = root.getBoundingClientRect().top - sectionTop
    // Short screens scroll the controls away before the cards begin to move.
    const approach = Math.max(
      0,
      Math.min(controls - 24, headerH + controls + cards[0].offsetHeight + 88 - vh),
    )
    const start = controls + headerH - approach
    const lead = Math.round(Math.max(start - headerH + 55, Math.min(500, vh * (mobile ? 0.39 : 0.55))))
    const top = headerH + 24
    const titleH = title.offsetHeight
    const titleScale = Math.min(1, 33 / parseFloat(getComputedStyle(title).fontSize), 58 / titleH)
    const landing = top + titleH * titleScale + 22
    const cardW = cards[0].offsetWidth
    const cardH = cards[0].offsetHeight
    const w = grid.offsetWidth
    const left = mobile ? 0 : Math.min(w * 0.73 - cardW / 2, w - cardW - 32)
    const stackTop = mobile
      ? start + Math.max(titleH, 48) + Math.min(66, Math.max(42, vh * 0.07))
      : start + Math.max(28, (vh - start - cardH) * 0.34)
    const nameTop = mobile ? start : stackTop + Math.max(0, (cardH - titleH - 76) / 2)
    const gap = parseFloat(getComputedStyle(grid).rowGap)
    const stride = cardH + gap
    const pad = Math.max(0, lead + landing - start)
    let lastDistance = -1
    const layout = cards.map((el, i) => {
      const row = Math.floor(i / cols)
      const col = i % cols
      const count = Math.min(cols, cards.length - row * cols)
      const rowTop = pad + start + row * stride
      const travel = Math.min(vh * 0.54, stride * 0.94)
      const begin = row ? Math.max(lead * 0.85, rowTop - vh - 25) : lead * 0.19
      const span = row ? travel : lead - begin
      const delay = (col / Math.max(1, count - 1)) * 0.58
      return { el, i, col, row, rowTop, begin, span, delay, dx: left - el.offsetLeft, last: -1 }
    })

    // Short department pages can reach the footer while cards still ignore clicks.
    // Fit the timeline into the remaining scroll, allowing for fractional CSS pixels.
    const last = layout[layout.length - 1]
    const end = last.begin + last.span
    root.style.paddingTop = `${pad}px`
    pager.style.top = `${(mobile ? nameTop + titleH / 2 - 24 : nameTop + titleH + 26) - start}px`
    const cueTop = mobile ? start + Math.max(titleH, 48) + 10 : nameTop + titleH + 92
    cue.style.top = `${cueTop - start}px`
    const sectionY = sectionTop + window.scrollY
    const available = document.documentElement.scrollHeight - vh - sectionY + headerH - approach - 1
    const duration = Math.min(end, available)

    render = () => {
      const scrolled = headerH + window.scrollY - sectionY - approach
      const distance = duration > 0 ? clamp(scrolled / duration) * end : end
      if (distance === lastDistance) return
      const previous = lastDistance
      lastDistance = distance
      const intro = Math.min(lead, distance)
      const stacked = distance < lead * 0.22
      if (previous < lead || distance < lead) {
        const lift = ease(intro / (lead * 0.46))
        const nameY = nameTop + (top - nameTop) * lift + intro - start
        title.style.transform = `translate3d(0,${nameY}px,0) scale(${1 + (titleScale - 1) * lift})`
        if (root.dataset.stack !== String(stacked)) {
          root.dataset.stack = String(stacked)
          pager.inert = !stacked
        }
        pager.style.opacity = String(1 - ease(intro / (lead * 0.22)))
        cue.style.opacity = pager.style.opacity
      }
      // Only revisit rows crossed since the last frame, including on a fast
      // reverse fling. A direct hash jump still initializes every crossed row.
      const low = Math.min(previous, distance)
      const high = Math.max(previous, distance)
      const firstRow = Math.max(0, Math.floor((low - pad - start) / stride))
      let firstOffset = 0
      for (let index = firstRow * cols; index < layout.length; index++) {
        const item = layout[index]
        if (previous >= 0 && item.row > 1 && item.begin > high) break
        const { el, i, col, row, rowTop, begin, span, delay, dx } = item
        const progress = clamp((distance - begin) / span)
        const p = ease((progress - delay) / (cols > 1 ? 0.42 : 1))
        const followsFront = !row || (mobile && row === 1)
        const key = followsFront && p < 1 ? -distance - 2 : p
        if (item.last === key) continue
        item.last = key
        // Earlier cards stay on top until the next card has slid clear.
        el.style.zIndex = String(cards.length - i)
        if (p === 1) {
          el.style.removeProperty('transform')
          el.style.removeProperty('pointer-events')
          el.style.removeProperty('opacity')
          el.dataset.dealt = 'true'
          continue
        }
        el.dataset.dealt = 'false'
        el.style.pointerEvents = !i && stacked ? '' : 'none'
        const arc = Math.sin(Math.PI * p)
        const depth = col * (1 - p)
        const origin = stackTop + intro - rowTop
        if (i === 0) firstOffset = origin * (1 - p)
        // The first phone pair is a real stack. Every later row slides from
        // underneath the preceding one, with each column starting in turn.
        const behind = row > 0
        const peek = mobile && row === 1
        const pileY = behind ? -stride + (peek ? firstOffset - 17 : 0) : origin
        const scale = (mobile ? (behind ? 0.88 : 0.93) : behind ? 0.87 : 1) - col * 0.035
        const tx =
          (dx + (peek ? 8 : 0)) * (1 - p) + 12 * depth + (mobile ? (i % 2 ? 10 : -10) : -36) * arc
        const ty = pileY * (1 - p) + depth * 10 - (behind ? 8 : 26) * arc
        const rotation = depth * 3 + (peek ? 2.5 * (1 - p) : 0) - arc * (mobile ? 1.5 : 3)
        el.style.opacity = behind && !peek ? String(ease(p / 0.16)) : '1'
        el.style.transform = `translate3d(${tx}px,${ty}px,0) rotate(${rotation}deg) scale(${scale + (1 - scale) * p})`
      }
    }
    render()
  }

  function scroll() {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      render()
    })
  }

  // A keyboard user need never scrub to expose a covered link.
  function focus(e: FocusEvent) {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-deck-card]')
    if (!card || card.dataset.dealt !== 'false' || (card === cards[0] && root.dataset.stack === 'true'))
      return
    const y = grid.getBoundingClientRect().top + card.offsetTop - header.offsetHeight - 20
    window.scrollBy({ top: y, behavior: 'instant' })
    render()
  }

  root.dataset.dealing = 'true'
  measure()
  const observer = new ResizeObserver(measure)
  for (const el of [grid, title, header, section, document.getElementById('home')]) {
    if (el) observer.observe(el)
  }
  window.addEventListener('scroll', scroll, { passive: true })
  grid.addEventListener('focusin', focus)
  return () => {
    disposed = true
    observer.disconnect()
    window.removeEventListener('scroll', scroll)
    grid.removeEventListener('focusin', focus)
    cancelAnimationFrame(raf)
    delete root.dataset.dealing
    delete root.dataset.stack
    root.style.removeProperty('padding-top')
    title.removeAttribute('style')
    pager.removeAttribute('style')
    cue.removeAttribute('style')
    for (const card of cards) {
      card.removeAttribute('style')
      delete card.dataset.dealt
    }
  }
}
