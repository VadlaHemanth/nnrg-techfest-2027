import { flushSync } from 'react-dom'
import { setFxDegraded } from '@/lib/fx'
import { waitForGlass } from '@/lib/glassReady'
import './switchFeedback.css'

let clearPrevious: (() => void) | undefined

// The status never takes focus, blocks a second press, or changes the scroll
// container. Start its compositor animation before React rebuilds the surfaces.
export function updateEffect(label: 'Motion' | 'Liquid Glass', change: () => void) {
  clearPrevious?.()
  const controller = new AbortController()
  const notice = document.createElement('div')
  notice.className = 'campus-intro switch-feedback'
  notice.setAttribute('data-glass-skip', '')
  notice.setAttribute('role', 'status')
  notice.textContent = `Updating ${label}…`
  document.body.append(notice)

  let frame = 0
  let task = 0
  let applied = false
  const limit = window.setTimeout(fallback, 12000)
  function finish() {
    if (controller.signal.aborted) return
    controller.abort()
    clearTimeout(limit)
    clearTimeout(task)
    cancelAnimationFrame(frame)
    window.removeEventListener('pagehide', finish)
    notice.remove()
    clearPrevious = undefined
    // A second switch or navigation can precede the first paint.
    if (!applied) change()
  }
  function fallback() {
    if (controller.signal.aborted) return
    // The hard deadline can fire between a WebGL commit and its first
    // drawing. Release only after the fallback controls are back in the DOM.
    flushSync(() => setFxDegraded(true))
    finish()
  }

  clearPrevious = finish
  window.addEventListener('pagehide', finish)
  frame = requestAnimationFrame(() => {
    task = window.setTimeout(() => {
      applied = true
      change()
      void waitForGlass(controller.signal).then(finish, fallback)
    }, 0)
  })
}
