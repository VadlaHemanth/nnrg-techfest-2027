import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Phone } from 'lucide-react'
import { Tabs } from '@/components/ui/Tabs'
import { LEADERSHIP, TEAM_GROUPS } from '@/data/teamOverview'
import { useNearViewport } from '@/hooks/useNearViewport'
import type { TeamPageSpec, TeamPerson, TeamSection as DirectoryPage } from '@/data/types'
import { useHydrated } from '@/lib/glassReady'
import { useMotionEnabled } from '@/state/motion'
import { cn } from '@/lib/utils'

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

const groups = [LEADERSHIP, ...Object.values(TEAM_GROUPS)]
const options = groups.map(({ key, chip }) => ({ value: key, label: chip }))

function DirectorySkeleton({ group }: { group: string }) {
  return (
    <div aria-hidden className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
      {[2, group === 'aiml' ? 4 : 3].map((rows, page) => (
        <div key={page} className="nnrg-glass-panel space-y-3 rounded-[24px] p-6 sm:p-7">
          <div className="wait-skeleton h-7 w-2/3 rounded-lg" />
          <div className="wait-skeleton mb-10 h-4 w-1/2 rounded-lg" />
          <div className="wait-skeleton h-4 w-1/3 rounded-lg" />
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center gap-3.5 rounded-2xl border border-[var(--border)] p-3.5">
              <div className="wait-skeleton size-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="wait-skeleton h-3 w-1/3 rounded" />
                <div className="wait-skeleton h-4 w-2/3 rounded" />
                {(!page || group === 'ds' || group === 'aiml') && (
                  <div className={cn('wait-skeleton w-1/2 rounded', page ? 'h-10' : 'h-3')} />
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function TeamSection() {
  const hydrated = useHydrated()
  const motionOn = useMotionEnabled()
  const sectionRef = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [hasEntered, setHasEntered] = useState(false)
  const nearView = useNearViewport(sectionRef)
  const [directory, setDirectory] = useState<readonly DirectoryPage[] | 'error' | null>(null)
  const enableMotion = hydrated && motionOn && (nearView || hasEntered)
  const group = groups[index]
  const current = index === 0 ? LEADERSHIP : directory && directory !== 'error' ? directory[index] : null

  // Preload the directory as Team approaches, including in reduced motion.
  // A selection during the request always uses the latest selected tab.
  const loadDirectory = nearView || hasEntered
  useEffect(() => {
    if (!loadDirectory) return
    let cancelled = false
    import('@/data/team').then(
      ({ TEAM_SECTIONS }) => { if (!cancelled) setDirectory(TEAM_SECTIONS) },
      () => { if (!cancelled) setDirectory('error') },
    )
    return () => { cancelled = true }
  }, [loadDirectory])

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHasEntered(true)
          io.disconnect()
        }
      },
      { threshold: 0.02 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const selectSection = (target: number) => {
    setHasEntered(true)
    setDirection(target >= index ? 1 : -1)
    setIndex(target)
  }

  const leftFolio = String(index * 2 + 1).padStart(2, '0')
  const rightFolio = String(index * 2 + 2).padStart(2, '0')

  const staticSpread = current && (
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
      className="nnrg-defer-paint nnrg-section-glass border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <div className="mx-auto max-w-[1280px]">
        <div>
          <h2
            id="team-heading"
            className="mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]"
          >
            Team Behind the Fest
          </h2>
          <p className="mt-2 max-w-xl text-base text-[#625960] dark:text-[#C7B7BE]">
            Leadership, faculty, and department student coordinators. Tap any phone number to call.
          </p>
        </div>

        {/* Liquid Glass group jump slider (manual tab selection, zero auto-rotation) */}
        <div className="mt-6 min-w-0">
          <Tabs
            aria-label="Team groups"
            size="lg"
            deferUntilVisible
            value={group.key}
            onValueChange={(key) => {
              const target = groups.findIndex((s) => s.key === key)
              if (target >= 0) selectSection(target)
            }}
            options={options}
          />
        </div>

        <p aria-live="polite" className="sr-only">
          {current ? `Showing ${group.chip} page` : directory !== 'error' && `Loading ${group.chip} coordinators`}
        </p>

        {/* Fanned-stack -> aligned-grid coordinator spread (lazy Motion when ON; static when OFF) */}
        <div className="mt-8" aria-busy={!current && directory !== 'error'}>
          {!current ? (
            directory === 'error' ? (
              <p role="alert">
                Couldn’t load coordinators.{' '}
                <button type="button" className="underline" onClick={() => window.location.reload()}>
                  Reload page
                </button>
              </p>
            ) : (
              <DirectorySkeleton group={group.key} />
            )
          ) : enableMotion ? (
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
      </div>
    </section>
  )
}
