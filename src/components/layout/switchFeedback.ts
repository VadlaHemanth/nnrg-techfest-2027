import { getGlassStatus, isGlassPreparing } from '@/state/glass'
import './switchFeedback.css'

let clearPrevious: (() => void) | undefined

// The status never takes focus, blocks a second press, or changes the scroll
// container. Start its compositor animation before React rebuilds the surfaces.
export function updateEffect(label: 'Motion' | 'Liquid Glass', change: () => void) {
  clearPrevious?.()
  const notice = document.createElement('div')
  notice.className = 'campus-intro switch-feedback'
  notice.setAttribute('data-glass-skip', '')
  notice.setAttribute('role', 'status')
  notice.textContent = `Updating ${label}…`
  document.body.append(notice)

  let frame = 0
  let poll = 0
  let applied = false
  const limit = window.setTimeout(finish, 4000)
  function finish() {
    clearTimeout(limit)
    clearTimeout(poll)
    cancelAnimationFrame(frame)
    window.removeEventListener('pagehide', finish)
    notice.remove()
    clearPrevious = undefined
    // A second switch or navigation can precede the first paint.
    if (!applied) change()
  }

  function check() {
    const waitingForDraw = getGlassStatus().mode === 'webgl' &&
      !document.querySelector('header [data-glass-ready]')
    if (isGlassPreparing() || waitingForDraw) poll = window.setTimeout(check, 60)
    else finish()
  }

  clearPrevious = finish
  window.addEventListener('pagehide', finish)
  frame = requestAnimationFrame(() => {
    // Yield the paint, without holding fast devices for a minimum duration.
    poll = window.setTimeout(() => {
      applied = true
      try {
        change()
        frame = requestAnimationFrame(check)
      } catch (error) {
        finish()
        throw error
      }
    }, 0)
  })
}
