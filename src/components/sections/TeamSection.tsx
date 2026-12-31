import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Pause, Phone, Play } from 'lucide-react'
import { Tabs } from '@/components/ui/Tabs'
import { TEAM_SECTIONS } from '@/data/team'
import type { TeamPageSpec, TeamPerson } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { useMotionEnabled } from '@/state/motion'
import { cn } from '@/lib/utils'
import {
  TeamAtmosphere,
  TeamCurtainStage,
  TeamScrollCue,
  useTeamCurtainReveal,
} from './TeamCurtainReveal'

const LazyTeamMotionSpread = lazy(() =>
  import('./TeamMotionSpread').then((m) => ({ default: m.TeamMotionSpread })),
)

function initialsOf(name: string | null): string {
  if (!name) return '–'
  const toks = name
    .replace(/^(Sri|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return toks
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
}

function cleanPhone(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10)
}

function PersonRow({ p }: { p: TeamPerson }) {
  const isTba = !p.name
  const phoneDigits = cleanPhone(p.phone)

  return (
    <li
      data-team-card=""
      className={cn(
        'flex items-center gap-3.5 rounded-2xl border p-3.5 transition-colors',
        isTba
          ? 'border-dashed border-[#E5DDDF] bg-[#FAF8F5]/70 dark:border-white/15 dark:bg-white/[0.03]'
          : 'border-[#E5DDDF] bg-[#FAF8F5]/90 dark:border-white/12 dark:bg-white/[0.06]',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold',
          isTba
            ? 'border border-[#E5DDDF] bg-white text-[#625960] dark:border-white/15 dark:bg-white/10 dark:text-[#C7B7BE]'
            : 'bg-[#450D20] text-white ring-1 ring-white/15',
        )}
      >
        {initialsOf(p.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold tracking-wider text-[#A6192E] uppercase dark:text-[#FF8C9A]">
          {p.role}
        </p>
        <p
          className={cn(
            'text-[15px] font-bold',
            isTba ? 'text-[#625960] dark:text-[#B8A7AE]' : 'text-[#171417] dark:text-[#F8F3F5]',
          )}
        >
          {p.name ?? 'To be announced'}
        </p>
        {p.sub && <p className="text-xs text-[#625960] dark:text-[#C7B7BE]">{p.sub}</p>}
        {phoneDigits && (
          <a
            href={`tel:+91${phoneDigits}`}
            className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#450D20] hover:text-[#A6192E] dark:text-[#FFD6DC] dark:hover:text-white"
          >
            <Phone aria-hidden="true" className="size-3.5" />
            <span>+91 {phoneDigits}</span>
          </a>
        )}
      </div>
    </li>
  )
}

function BookPage({ spec, folio }: { spec: TeamPageSpec; folio: string }) {
  return (
    <div className="nnrg-glass-panel flex h-full flex-col justify-between rounded-[24px] p-6 sm:p-7">
      <div>
        <div className="border-b border-[#E5DDDF] pb-4 dark:border-white/12">
          <h3 className="text-xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">
            {spec.title}
          </h3>
          <p className="mt-0.5 text-sm text-[#625960] dark:text-[#C7B7BE]">{spec.sub}</p>
        </div>

        <div className="mt-5 space-y-5">
          {spec.groups.map((g) => (
            <div key={g.h}>
              <h4 className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#625960] uppercase dark:text-[#C7B7BE]">
                {g.h}
              </h4>
              <ul className="space-y-2.5">
                {g.people.map((p, i) => (
                  <PersonRow key={`${g.h}-${i}`} p={p} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <footer className="mt-6 flex items-center justify-between border-t border-[#E5DDDF]/70 pt-3 text-xs font-medium text-[#625960] dark:border-white/10 dark:text-[#C7B7BE]">
        <span>Tech Fest 2027</span>
        <span className="tabular-nums">{folio}</span>
      </footer>
    </div>
  )
}

export function TeamSection() {
  const hydrated = useHydrated()
  const motionOn = useMotionEnabled()
  const enableMotion = hydrated && motionOn
  const sectionRef = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [autoTurn, setAutoTurn] = useState(true)
  const [inView, setInView] = useState(false)
  const [hasEntered, setHasEntered] = useState(false)
  const [visibleTab, setVisibleTab] = useState(true)
  const revealPhase = useTeamCurtainReveal(sectionRef, motionOn)
  const revealActive = revealPhase === 'armed' || revealPhase === 'playing'

  const current = TEAM_SECTIONS[index] ?? TEAM_SECTIONS[0]
  const effectiveAuto = motionOn && autoTurn && inView && visibleTab

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting)
        if (hit) setHasEntered(true)
        setInView(entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.2))
      },
      { threshold: [0.02, 0.2] },
    )
    io.observe(el)
    const visibility = () => setVisibleTab(!document.hidden)
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])

  useEffect(() => {
    if (!effectiveAuto) return
    const id = window.setInterval(() => {
      setDirection(1)
      setIndex((i) => (i + 1) % TEAM_SECTIONS.length)
    }, 4500)
    return () => window.clearInterval(id)
  }, [effectiveAuto])

  const jumpTo = (target: number) => {
    setHasEntered(true)
    setAutoTurn(false)
    setDirection(target >= index ? 1 : -1)
    setIndex((target + TEAM_SECTIONS.length) % TEAM_SECTIONS.length)
  }

  const leftFolio = String(index * 2 + 1).padStart(2, '0')
  const rightFolio = String(index * 2 + 2).padStart(2, '0')

  const staticSpread = (
    <div
      key={current.key}
      data-team-layout="static"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6"
    >
      <BookPage spec={current.left} folio={leftFolio} />
      <BookPage spec={current.right} folio={rightFolio} />
    </div>
  )

  return (
    <section
      id="team"
      ref={sectionRef}
      aria-labelledby="team-heading"
      onPointerDownCapture={(e) => {
        if (!(e.target as HTMLElement).closest('[aria-pressed]')) setAutoTurn(false)
      }}
      onFocusCapture={(e) => {
        if (!(e.target as HTMLElement).closest('[aria-pressed]')) setAutoTurn(false)
      }}
      data-team-reveal={revealPhase}
      className="nnrg-defer-paint nnrg-section-glass nnrg-team-section border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <TeamAtmosphere />
      <div
        className="nnrg-team-content mx-auto max-w-[1280px]"
        inert={revealActive}
      >
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h2
              id="team-heading"
              className="nnrg-team-heading mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]"
            >
              <span className="nnrg-team-heading-line nnrg-team-heading-line--primary">Team Behind</span>{' '}
              <span className="nnrg-team-heading-line nnrg-team-heading-line--accent">the Fest</span>
              <span className="nnrg-team-underline" aria-hidden="true" />
            </h2>
            <p className="nnrg-team-desc mt-2 max-w-xl text-base text-[#625960] dark:text-[#C7B7BE]">
              Leadership, faculty, and department student coordinators. Tap any phone number to call.
            </p>
          </div>

          <div className="nnrg-team-controls">
            <button
              type="button"
              aria-label="Previous team section"
              onClick={() => jumpTo(index - 1)}
              className="nnrg-team-btn nnrg-team-btn--icon"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next team section"
              onClick={() => jumpTo(index + 1)}
              className="nnrg-team-btn nnrg-team-btn--icon"
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>

            {motionOn && (
              <button
                type="button"
                aria-pressed={autoTurn}
                onClick={() => setAutoTurn((a) => !a)}
                className="nnrg-team-btn nnrg-team-btn--primary"
              >
                {autoTurn ? (
                  <Pause aria-hidden="true" className="size-4" />
                ) : (
                  <Play aria-hidden="true" className="size-4" />
                )}
                {autoTurn ? 'Pause' : 'Resume'}
              </button>
            )}
          </div>
        </div>

        {/* Liquid Glass group jump slider */}
        <div className="mt-6 min-w-0">
          <Tabs
            aria-label="Team groups"
            size="lg"
            deferUntilVisible
            value={current.key}
            onValueChange={(key) => {
              const target = TEAM_SECTIONS.findIndex((s) => s.key === key)
              if (target >= 0) jumpTo(target)
            }}
            options={TEAM_SECTIONS.map((sec) => ({
              value: sec.key,
              label: sec.chip,
            }))}
          />
        </div>

        <p aria-live={effectiveAuto ? 'off' : 'polite'} className="sr-only">
          Showing {current.chip} page
        </p>

        {/* Fanned-stack -> aligned-grid coordinator spread (lazy Motion when ON; static when OFF) */}
        <div className="mt-8">
          {enableMotion ? (
            <Suspense fallback={staticSpread}>
              <LazyTeamMotionSpread
                sectionKey={current.key}
                left={current.left}
                right={current.right}
                leftFolio={leftFolio}
                rightFolio={rightFolio}
                direction={direction}
                revealed={hasEntered}
              />
            </Suspense>
          ) : (
            staticSpread
          )}
        </div>

        <TeamScrollCue />
      </div>
      {revealActive && <TeamCurtainStage />}
    </section>
  )
}
