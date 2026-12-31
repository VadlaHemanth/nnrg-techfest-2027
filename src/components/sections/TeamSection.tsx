import { useEffect, useRef, useState } from 'react'
import { Tabs } from '@/components/ui/Tabs'
import { TEAM_SECTIONS } from '@/data/team'
import { useHydrated } from '@/lib/glassReady'
import { useMotionEnabled } from '@/state/motion'
import {
  TeamAtmosphere,
  TeamCurtainStage,
  TeamScrollCue,
  useTeamCurtainReveal,
} from './TeamCurtainReveal'
import { TeamMotionSpread } from './TeamMotionSpread'

// Once per page load: the static/reduced-motion card fade plays on first visibility only.
let teamFadePlayed = false

export function TeamSection() {
  const hydrated = useHydrated()
  const motionOn = useMotionEnabled()
  const enableMotion = hydrated && motionOn
  const sectionRef = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(0)
  const [autoTurn, setAutoTurn] = useState(true)
  const [inView, setInView] = useState(false)
  const [hasEntered, setHasEntered] = useState(false)
  const [visibleTab, setVisibleTab] = useState(true)
  const [fadeStage, setFadeStage] = useState<'idle' | 'fade' | 'done'>('idle')
  const [fadeKey, setFadeKey] = useState<string | null>(null)
  const revealPhase = useTeamCurtainReveal(sectionRef, motionOn)
  const revealActive = revealPhase === 'armed' || revealPhase === 'playing'
  const revealDoneRef = useRef(revealPhase === 'done')

  const current = TEAM_SECTIONS[index] ?? TEAM_SECTIONS[0]
  const effectiveAuto = motionOn && autoTurn && inView && visibleTab

  useEffect(() => {
    revealDoneRef.current = revealPhase === 'done'
  }, [revealPhase])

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
    let timer = 0
    const schedule = (delay: number) => {
      timer = window.setTimeout(() => {
        // Hold the turn while the curtain or magnetic landing is still running.
        if (!revealDoneRef.current) {
          schedule(150)
          return
        }
        setIndex((i) => (i + 1) % TEAM_SECTIONS.length)
        schedule(4500)
      }, delay)
    }
    schedule(4500)
    return () => window.clearTimeout(timer)
  }, [effectiveAuto])

  useEffect(() => {
    if (!hydrated || !hasEntered) return
    if (enableMotion || teamFadePlayed) {
      const id = window.setTimeout(() => setFadeStage('done'), 0)
      return () => window.clearTimeout(id)
    }
    const key = current.key
    const start = window.setTimeout(() => {
      teamFadePlayed = true
      setFadeKey(key)
      setFadeStage('fade')
    }, 0)
    return () => window.clearTimeout(start)
  }, [hydrated, hasEntered, enableMotion, current.key])

  useEffect(() => {
    if (fadeStage !== 'fade') return
    const id = window.setTimeout(() => setFadeStage('done'), 280)
    return () => window.clearTimeout(id)
  }, [fadeStage])

  const jumpTo = (target: number) => {
    setHasEntered(true)
    setAutoTurn(false)
    setIndex((target + TEAM_SECTIONS.length) % TEAM_SECTIONS.length)
  }

  const leftFolio = String(index * 2 + 1).padStart(2, '0')
  const rightFolio = String(index * 2 + 2).padStart(2, '0')

  const cardState = !hydrated
    ? 'wait'
    : !enableMotion
      ? fadeStage === 'fade' && fadeKey === current.key
        ? 'fade'
        : fadeStage === 'done'
          ? undefined
          : 'wait'
      : undefined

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
      data-team-cards={cardState}
      className="nnrg-defer-paint nnrg-section-glass nnrg-team-section border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <TeamAtmosphere />
      <div className="nnrg-team-content mx-auto max-w-[1280px]" inert={revealActive}>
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

        {/* Magnetic Landing card spread (whole-card travel, rest is natural layout) */}
        <div className="mt-8">
          <TeamMotionSpread
            sectionKey={current.key}
            left={current.left}
            right={current.right}
            leftFolio={leftFolio}
            rightFolio={rightFolio}
          />
        </div>

        <TeamScrollCue />
      </div>
      {revealActive && <TeamCurtainStage />}
    </section>
  )
}
