import { useEffect, useRef, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import {
  closeRegisterRedirect,
  useRegisterRedirect,
  type RegisterRedirectState,
} from '@/state/registerRedirect'

const COUNTDOWN_SECONDS = 3

function RegisterRedirectPanel({ state }: { state: RegisterRedirectState }) {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS)
  const [progress, setProgress] = useState(0)
  const [opened, setOpened] = useState(false)
  const [popupBlocked, setPopupBlocked] = useState(false)
  const cancelBtnRef = useRef<HTMLButtonElement>(null)
  const redirectedRef = useRef(false)

  useEffect(() => {
    cancelBtnRef.current?.focus({ preventScroll: true })

    const totalMs = COUNTDOWN_SECONDS * 1000
    const start = performance.now()
    let raf = 0

    const launchExternal = () => {
      if (redirectedRef.current) return
      redirectedRef.current = true
      setOpened(true)
      const win = window.open(state.event.registerUrl, '_blank', 'noopener,noreferrer')
      if (win) {
        window.setTimeout(() => closeRegisterRedirect(), 350)
      } else {
        setPopupBlocked(true)
      }
    }

    const tick = (now: number) => {
      const elapsed = now - start
      const ratio = Math.min(1, elapsed / totalMs)
      setProgress(ratio)
      setSecondsLeft(Math.max(1, Math.ceil((totalMs - elapsed) / 1000)))
      if (elapsed >= totalMs) {
        launchExternal()
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeRegisterRedirect()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [state])

  const { event } = state
  const dept = DEPARTMENT_BY_ID[event.dept]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-redirect-title"
      aria-describedby="register-redirect-desc"
      data-glass-skip=""
      data-register-redirect=""
      className="fixed inset-0 z-[95] flex items-center justify-center p-4"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close redirect screen"
        data-glass-skip=""
        onClick={closeRegisterRedirect}
        className="fixed inset-0 cursor-default border-0 bg-[#12060c]/45 backdrop-blur-xl dark:bg-black/68"
      />
      <div
        data-glass-skip=""
        className="relative z-10 w-full max-w-md overflow-hidden rounded-[28px] border border-white/55 bg-[#FAF8F5]/92 p-6 text-[#171417] shadow-[0_28px_80px_rgba(25,6,14,0.28),inset_0_1px_1px_rgba(255,255,255,0.88)] backdrop-blur-2xl sm:p-7 dark:border-white/20 dark:bg-[#190c13]/92 dark:text-[#F8F3F5] dark:shadow-[0_28px_80px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.16)]"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center rounded-full bg-[#F7E9EC] px-3 py-1 text-xs font-semibold text-[#450D20] dark:bg-[#A6192E]/32 dark:text-[#FFD6DC]">
            {dept.fullName}
          </span>
          <button
            ref={cancelBtnRef}
            type="button"
            aria-label="Cancel redirect"
            onClick={closeRegisterRedirect}
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-black/[0.05] text-[#625960] transition-colors hover:bg-black/[0.1] hover:text-[#171417] dark:bg-white/[0.08] dark:text-[#C7B7BE] dark:hover:bg-white/[0.16] dark:hover:text-white"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <h2
          id="register-redirect-title"
          className="mt-4 text-2xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]"
        >
          {event.name}
        </h2>
        {(event.fee || event.team || event.date) && (
          <p className="mt-1 text-sm text-[#625960] dark:text-[#C7B7BE]">
            {[event.fee, event.team, event.date].filter(Boolean).join(' · ')}
          </p>
        )}

        <div className="mt-6 rounded-2xl border border-[#E5DDDF] bg-white/75 p-4 dark:border-white/12 dark:bg-white/[0.05]">
          <div className="flex items-center justify-between gap-3 text-sm">
            <p id="register-redirect-desc" className="font-medium text-[#423A40] dark:text-[#DFD1D7]">
              {popupBlocked
                ? 'Tap Open now to launch the official registration form.'
                : opened
                  ? 'Opening official registration form…'
                  : 'Redirecting to official registration form…'}
            </p>
            <span
              aria-live="polite"
              data-countdown=""
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#A6192E] text-sm font-bold text-white tabular-nums"
            >
              {opened ? '✓' : secondsLeft}
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5DDDF] dark:bg-white/12"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#A6192E] via-[#D92647] to-[#FF5367]"
              style={{ width: `${Math.max(6, Math.round(progress * 100))}%` }}
            />
          </div>
          <p className="mt-2.5 text-[11px] font-medium tracking-wide text-[#625960] tabular-nums dark:text-[#C7B7BE]">
            3 · 2 · 1 — Official NNRG Tech Fest 2027 Form
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <a
            href={event.registerUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              redirectedRef.current = true
              window.setTimeout(() => closeRegisterRedirect(), 120)
            }}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#A6192E] px-5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(166,25,46,0.32)] transition-colors hover:bg-[#8e1427]"
          >
            <span>Open now</span>
            <ExternalLink aria-hidden="true" className="size-4" />
          </a>
          <button
            type="button"
            onClick={closeRegisterRedirect}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#E5DDDF] bg-white/80 px-5 text-sm font-semibold text-[#171417] transition-colors hover:bg-white dark:border-white/16 dark:bg-white/[0.08] dark:text-[#F8F3F5] dark:hover:bg-white/[0.14]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Sleek Liquid Glass Redirecting screen triggered after the radial sweep from
 * any event card `Register` button or `Open Registration Form` in Details.
 */
export function RegisterRedirectOverlay() {
  const state = useRegisterRedirect()
  if (!state) return null
  return <RegisterRedirectPanel key={state.startedAt} state={state} />
}
