import { getMotionEnabled, subscribeMotion } from '@/state/motion'
import { setFxDegraded } from './fx'

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

async function prepare() {
  const fonts = document.fonts.ready
  const critical = Array.from(
    document.querySelectorAll<HTMLImageElement>(
      '#campus-loader img, header img, #home [data-hero-base] img',
    ),
  )
  const assets = Promise.allSettled(critical.map(image => image.decode()))
  const [, results] = await Promise.all([fonts, assets])
  return results.every(result => result.status === 'fulfilled')
}

export function startCurtain() {
  const root = document.documentElement
  if (!root.hasAttribute('data-campus-loading')) return
  const controller = new AbortController()
  const signal = controller.signal
  const skip = document.getElementById('campus-continue') as HTMLButtonElement | null
  let timer: number | undefined

  function finish() {
    if (signal.aborted) return
    const restoreFocus = document.activeElement?.closest('#campus-loader')
    window.clearTimeout(timer)
    controller.abort()
    window.dispatchEvent(new Event('campus:ready'))
    if (restoreFocus) document.querySelector<HTMLElement>('header .site-logo')?.focus({ preventScroll: true })
  }

  function fallback() {
    if (signal.aborted) return
    setFxDegraded(true)
    finish()
  }

  window.addEventListener('campus:timeout', fallback, { signal })
  window.addEventListener('pagehide', finish, { signal })

  async function boot() {
    while (!document.querySelector('main h1') && !signal.aborted) await frame()
    if (signal.aborted) return
    await frame()
    let ready: boolean
    try {
      ready = await prepare()
    } catch {
      fallback()
      return
    }
    if (signal.aborted) return
    if (!ready || !skip || !root.dataset.campusIntro || !getMotionEnabled()) return finish()
    try {
      localStorage.setItem('nnrg.welcome.v1', 'seen')
    } catch { /* The current visit still works without storage. */ }
    const started = performance.getEntriesByName('campus-welcome')[0]?.startTime ?? performance.now()
    const remaining = Math.ceil(started + 5000 - performance.now())
    if (remaining <= 0 || location.hash || location.search) return finish()
    skip.disabled = false
    skip.addEventListener('click', finish, { signal })
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') finish()
    }, { signal })
    window.addEventListener('hashchange', finish, { signal })
    const unsubscribe = subscribeMotion(() => { if (!getMotionEnabled()) finish() })
    signal.addEventListener('abort', unsubscribe)
    timer = window.setTimeout(finish, remaining)
  }
  void boot()
}
