import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { useFxMode } from '@/lib/fx'
import { glassModule, nextFrame } from '@/lib/glassReady'
import { loadGlassSweep, warmOpening } from '@/lib/glassSweep'
import { isGlassPreparing } from '@/state/glass'

const LABEL = 'Slide to open'

const useSlideCode = glassModule(() =>
  import('@/components/liquid-glass/glass-slide-to-confirm').then((m) => ({ default: m.GlassSlideToConfirm })),
)

const OPENING = 'Opening'

let opened: Promise<void> | null = null

// One opening per document, whichever control asks for it. The Liquid Glass
// slider turns into its own "Opening" pill; the plain slider and the
// single-tap alternative leave the same place to the loader's pill. Either
// says "Opening" until startup releases the page.
function open(control: Element | null = null, kit = false) {
  opened ??= new Promise<void>((resolve) => {
    const root = document.documentElement
    window.addEventListener('campus:ready', () => resolve(), { once: true })
    if (!root.hasAttribute('data-campus-loading')) return resolve()
    root.dataset.campusGate = 'opening'
    root.dataset.campusOpening = kit ? 'kit' : 'pill'
    const status = document.querySelector('.campus-wait-text')
    // A new text node, so assistive technology announces it.
    if (status) status.replaceChildren(document.createTextNode(OPENING))
    window.dispatchEvent(new CustomEvent('campus:opening', { detail: { control } }))
  })
  return opened
}

// The kit's first WebGL frame of the thumb marks the slider as drawn.
function firstDraw(host: Element, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (host.hasAttribute('data-glass-moving')) return resolve()
    const observer = new MutationObserver(() => {
      if (host.hasAttribute('data-glass-moving')) done()
    })
    // A renderer that never draws (a lost context) leaves the flat thumb: offer it anyway.
    const cap = window.setTimeout(() => done(), 3000)
    const done = () => {
      observer.disconnect()
      window.clearTimeout(cap)
      resolve()
    }
    observer.observe(host, { attributes: true, attributeFilter: ['data-glass-moving'] })
    signal.addEventListener('abort', done)
  })
}

// The curtain's gate. It shows "Please wait" until the slider itself is
// mounted, its fonts are in and it has painted, and only then offers it.
export function CampusGate() {
  const fx = useFxMode()
  // Offer one slider: wait for the graphics check instead of swapping the
  // lightweight slider for the Liquid Glass one under the visitor.
  const [deciding, setDeciding] = useState(isGlassPreparing)
  useEffect(() => {
    if (!deciding) return
    let frame = requestAnimationFrame(function check() {
      if (isGlassPreparing()) frame = requestAnimationFrame(check)
      else setDeciding(false)
    })
    return () => cancelAnimationFrame(frame)
  }, [deciding])
  const Slide = useSlideCode(!deciding && fx === 'full')?.default
  const mode = deciding ? null : fx === 'full' ? (Slide ? 'glass' : null) : 'plain'
  const [ready, setReady] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const keep = useRef<HTMLDivElement>(null)

  // "Loading" stays until the slider is loaded, drawn (its thumb's first
  // WebGL frame for the Liquid Glass one) and painted.
  useLayoutEffect(() => {
    if (!mode) return
    let current = true
    const stop = new AbortController()
    void (async () => {
      await document.fonts.ready
      const host = keep.current?.querySelector('[data-glass-host]')
      if (mode === 'glass' && host) await firstDraw(host, stop.signal)
      await nextFrame()
      await nextFrame()
      if (!current) return
      setReady(mode)
      const root = document.documentElement
      // A slider that arrives after the plain Open button takes its place.
      if (root.dataset.campusGate === 'wait' || root.dataset.campusGate === 'plain') {
        root.dataset.campusGate = 'slide'
        const plain = document.getElementById('campus-open')
        if (plain) plain.hidden = true
      }
    })()
    return () => {
      current = false
      stop.abort()
    }
  }, [mode])

  // Dragging the thumb leans the page in, and the opening sweep is made ahead
  // while the visitor reaches for it.
  const shown = ready !== null && ready === mode
  useEffect(() => {
    const host = keep.current?.querySelector('[data-glass-host]')
    if (mode !== 'glass' || !shown || !host) return
    let release = () => {}
    let current = true
    void loadGlassSweep().then((mod) => {
      if (!current || !host.isConnected) return
      release = mod.pullPage(host, 'center')
      void warmOpening(host)
    }, () => {})
    // The lean ends with the slide: the opening sweep leans the page itself,
    // and a lean that keeps copying the page would starve its first draws.
    const slid = () => release()
    window.addEventListener('campus:opening', slid, { once: true })
    return () => {
      current = false
      window.removeEventListener('campus:opening', slid)
      release()
    }
  }, [mode, shown])

  // Once slid, the loader itself says "Please wait": the slider leaves, so
  // nothing on the curtain competes with the page's own drawing.
  useEffect(() => {
    const onOpening = () => setBusy(true)
    window.addEventListener('campus:opening', onOpening)
    return () => window.removeEventListener('campus:opening', onOpening)
  }, [])
  // The thumb's nudge waits until the page is drawn and warm behind the
  // curtain: an idle lens leaves the shared renderer to the page.
  const [prepared, setPrepared] = useState(() => 'campusPrepared' in document.documentElement.dataset)
  useEffect(() => {
    if (prepared) return
    const root = document.documentElement
    const observer = new MutationObserver(() => {
      if ('campusPrepared' in root.dataset) setPrepared(true)
    })
    observer.observe(root, { attributes: true, attributeFilter: ['data-campus-prepared'] })
    return () => observer.disconnect()
  }, [prepared])

  // The plain slider leaves once slid: the loader's pill says Opening there.
  if (busy && mode !== 'glass') return null
  return (
    <div className="campus-gate-controls" data-ready={shown ? '' : undefined}>
      {mode === 'glass' && Slide ? (
        <div ref={keep} data-sweep-keep="" className="campus-slide-keep">
          <Slide
            onConfirm={() => open(keep.current?.querySelector('[data-glass-host]') ?? null, true)}
            size="lg"
            fill={false}
            fillClassName="bg-transparent text-[#fff9f4]"
            pendingLabel={OPENING}
            successLabel={OPENING}
            shimmer={false}
            hint={shown && prepared && !busy}
            disabled={!shown}
            className="campus-slide"
          >
            {LABEL}
          </Slide>
        </div>
      ) : mode === 'plain' ? (
        <PlainSlide disabled={!shown} />
      ) : null}
      <button type="button" className="campus-skip" disabled={!shown || busy} onClick={() => void open(keep.current)}>
        Open without sliding
      </button>
    </div>
  )
}

// The lightweight gate for CSS, opaque and Off glass: the same deliberate
// slide and keys, drawn without WebGL.
function PlainSlide({ disabled }: { disabled: boolean }) {
  const [value, setValue] = useState(0)
  const drag = useRef<{ id: number; x: number; from: number; travel: number } | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const done = value >= 100
  const commit = (next: number) => {
    setValue(next)
    if (next >= 100) void open(track.current)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || done || event.button) return
    const box = track.current!.getBoundingClientRect()
    const thumb = box.height
    const travel = box.width - thumb
    const at = box.left + (value / 100) * travel
    // Only the thumb starts a slide: a tap on the track never jumps to the end.
    if (event.clientX < at - 8 || event.clientX > at + thumb + 8) return
    drag.current = { id: event.pointerId, x: event.clientX, from: value, travel }
    setDragging(true)
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const next = Math.max(0, Math.min(100, d.from + ((event.clientX - d.x) / d.travel) * 100))
    if (next >= 100) {
      drag.current = null
      setDragging(false)
      commit(100)
    } else setValue(next)
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    setDragging(false)
    commit(value >= 90 ? 100 : 0)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || done) return
    const step = { ArrowRight: 10, ArrowUp: 10, PageUp: 20, ArrowLeft: -10, ArrowDown: -10, PageDown: -20 }[event.key]
    if (step === undefined && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 100 : Math.max(0, Math.min(100, value + step!))
    commit(next)
  }

  return (
    <div
      ref={track}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={LABEL}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      aria-valuetext={`${Math.round(value)}%`}
      aria-disabled={disabled || undefined}
      className="campus-plain-slide"
      data-dragging={dragging ? '' : undefined}
      style={{ '--slide': value / 100 } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <span className="campus-plain-label" aria-hidden>{LABEL}</span>
      <span className="campus-plain-thumb" aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </span>
    </div>
  )
}
