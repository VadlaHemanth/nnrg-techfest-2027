import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { useFxMode } from '@/lib/fx'
import { glassModule, nextFrame } from '@/lib/glassReady'

const LABEL = 'Slide to open'
const WAIT = 'Please wait'

const useSlideCode = glassModule(() =>
  import('@/components/liquid-glass/glass-slide-to-confirm').then((m) => ({ default: m.GlassSlideToConfirm })),
)

let opened: Promise<void> | null = null

// One opening per document, whichever control asks for it. The loader keeps
// saying "Please wait" until startup releases the page.
function open() {
  opened ??= new Promise<void>((resolve) => {
    const root = document.documentElement
    window.addEventListener('campus:ready', () => resolve(), { once: true })
    if (!root.hasAttribute('data-campus-loading')) return resolve()
    root.dataset.campusGate = 'opening'
    window.dispatchEvent(new Event('campus:opening'))
  })
  return opened
}

// The curtain's gate. It shows "Please wait" until the slider itself is
// mounted, its fonts are in and it has painted, and only then offers it.
export function CampusGate() {
  const fx = useFxMode()
  const Slide = useSlideCode(fx === 'full')?.default
  const mode = fx === 'full' ? (Slide ? 'glass' : null) : 'plain'
  const [ready, setReady] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useLayoutEffect(() => {
    if (!mode) return
    let current = true
    void (async () => {
      await document.fonts.ready
      await nextFrame()
      await nextFrame()
      if (!current) return
      setReady(mode)
      const root = document.documentElement
      if (root.dataset.campusGate === 'wait') root.dataset.campusGate = 'slide'
    })()
    return () => {
      current = false
    }
  }, [mode])

  useEffect(() => {
    const onOpening = () => setBusy(true)
    window.addEventListener('campus:opening', onOpening)
    return () => window.removeEventListener('campus:opening', onOpening)
  }, [])

  const shown = ready !== null && ready === mode
  return (
    <div className="campus-gate-controls" data-ready={shown ? '' : undefined}>
      {mode === 'glass' && Slide ? (
        <Slide
          onConfirm={open}
          pendingLabel={WAIT}
          size="lg"
          fillClassName="bg-[#DE0301] text-white"
          hint={shown}
          disabled={!shown}
          className="campus-slide"
        >
          {LABEL}
        </Slide>
      ) : mode === 'plain' ? (
        <PlainSlide disabled={!shown} busy={busy} />
      ) : null}
      <button type="button" className="campus-skip" disabled={!shown || busy} onClick={() => void open()}>
        Open without sliding
      </button>
    </div>
  )
}

// The lightweight gate for CSS, opaque and Off glass: the same deliberate
// slide and keys, drawn without WebGL.
function PlainSlide({ disabled, busy }: { disabled: boolean; busy: boolean }) {
  const [value, setValue] = useState(0)
  const drag = useRef<{ id: number; x: number; from: number; travel: number } | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const done = busy || value >= 100
  const commit = (next: number) => {
    setValue(next)
    if (next >= 100) void open()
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
      aria-valuetext={busy ? WAIT : `${Math.round(value)}%`}
      aria-disabled={disabled || undefined}
      aria-busy={busy || undefined}
      className="campus-plain-slide"
      data-dragging={dragging ? '' : undefined}
      style={{ '--slide': value / 100 } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <span className="campus-plain-fill" aria-hidden />
      <span className="campus-plain-label" aria-hidden>{busy ? WAIT : LABEL}</span>
      <span className="campus-plain-thumb" aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </span>
    </div>
  )
}
