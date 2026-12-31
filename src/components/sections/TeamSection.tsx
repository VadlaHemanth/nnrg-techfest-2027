import { useEffect, useRef, useState } from 'react'
import { TEAM_SECTIONS } from '@/data/team'
import { useHydrated } from '@/lib/glassReady'
import { useMotionEnabled } from '@/state/motion'
import {
  TeamAtmosphere,
  TeamCurtainStage,
  TeamScrollCue,
  useTeamCurtainReveal,
} from './TeamCurtainReveal'
import { TeamDepartmentTabs } from './TeamDepartmentTabs'
import { TeamMotionSpread } from './TeamMotionSpread'

// Remembers the visitor's department across SPA route changes within one page load.
let teamSelectionKey: string | null = null

const TAB_ID_PREFIX = 'team-tab'
const PANEL_ID = 'team-panel'

function initialSelectionIndex(): number {
  if (!teamSelectionKey) return 0
  const found = TEAM_SECTIONS.findIndex((section) => section.key === teamSelectionKey)
  return found >= 0 ? found : 0
}

export function TeamSection() {
  const hydrated = useHydrated()
  const motionOn = useMotionEnabled()
  const enableMotion = hydrated && motionOn
  const sectionRef = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(initialSelectionIndex)
  const [replay, setReplay] = useState(0)
  const [hasEntered, setHasEntered] = useState(false)
  const curtainPhase = useTeamCurtainReveal(sectionRef, motionOn)

  const manual = replay > 0
  const revealPhase = manual ? 'done' : curtainPhase
  const curtainActive = curtainPhase === 'armed' || curtainPhase === 'playing'
  const showCurtain = curtainActive && !manual

  const current = TEAM_SECTIONS[index] ?? TEAM_SECTIONS[0]

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = window.setTimeout(() => setHasEntered(true), 0)
      return () => window.clearTimeout(id)
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setHasEntered(true)
        io.disconnect()
      },
      { threshold: 0.12 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const activate = (target: number) => {
    const total = TEAM_SECTIONS.length
    const nextIndex = ((target % total) + total) % total
    const nextSection = TEAM_SECTIONS[nextIndex]
    if (!nextSection) return
    teamSelectionKey = nextSection.key
    setHasEntered(true)
    setIndex(nextIndex)
    setReplay((nonce) => nonce + 1)
  }

  const leftFolio = String(index * 2 + 1).padStart(2, '0')
  const rightFolio = String(index * 2 + 2).padStart(2, '0')

  const playMode = !enableMotion ? null : manual ? 'manual' : curtainPhase === 'playing' ? 'initial' : null
  const cardState = !hydrated ? 'wait' : enableMotion ? undefined : hasEntered ? 'fade' : 'wait'

  return (
    <section
      id="team"
      ref={sectionRef}
      aria-labelledby="team-heading"
      data-team-reveal={revealPhase}
      data-team-play={playMode ?? undefined}
      data-team-cards={cardState}
      className="nnrg-defer-paint nnrg-section-glass nnrg-team-section border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <TeamAtmosphere />
      <div className="nnrg-team-content mx-auto max-w-[1280px]">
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

        <div className="mt-6 min-w-0">
          <TeamDepartmentTabs
            items={TEAM_SECTIONS.map((section) => ({ key: section.key, label: section.chip }))}
            selectedIndex={index}
            onActivate={activate}
            tabIdPrefix={TAB_ID_PREFIX}
            panelId={PANEL_ID}
            ariaLabel="Team departments"
          />
        </div>

        <p aria-live="polite" className="sr-only">
          Showing {current.chip} page
        </p>

        {/* Magnetic Landing card spread (whole-card travel, rest is natural layout) */}
        <div
          id={PANEL_ID}
          role="tabpanel"
          aria-labelledby={`${TAB_ID_PREFIX}-${current.key}`}
          className="mt-8"
        >
          <TeamMotionSpread
            key={`${current.key}-${replay}`}
            sectionKey={current.key}
            left={current.left}
            right={current.right}
            leftFolio={leftFolio}
            rightFolio={rightFolio}
          />
        </div>

        <TeamScrollCue />
      </div>
      {showCurtain && <TeamCurtainStage />}
    </section>
  )
}
