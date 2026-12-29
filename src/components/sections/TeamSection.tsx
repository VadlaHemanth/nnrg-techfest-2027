import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Pause, Phone, Play } from 'lucide-react'
import { ButtonGroup, ButtonGroupItem, ButtonGroupSeparator } from '@/components/ui/ButtonGroup'
import { TEAM_SECTIONS } from '@/data/team'
import type { TeamPageSpec, TeamPerson } from '@/data/types'
import { useMotionEnabled } from '@/state/motion'
import { cn } from '@/lib/utils'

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
      className={cn(
        'flex items-center gap-3.5 rounded-2xl border p-3.5',
        isTba
          ? 'border-dashed border-[#E5DDDF] bg-[#FAF8F5]/70'
          : 'border-[#E5DDDF] bg-[#FAF8F5]',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold',
          isTba
            ? 'border border-[#E5DDDF] bg-white text-[#625960]'
            : 'bg-[#450D20] text-white',
        )}
      >
        {initialsOf(p.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold tracking-wider text-[#A6192E] uppercase">
          {p.role}
        </p>
        <p className={cn('truncate text-[15px] font-bold', isTba ? 'text-[#625960]' : 'text-[#171417]')}>
          {p.name ?? 'To be announced'}
        </p>
        {p.sub && <p className="truncate text-xs text-[#625960]">{p.sub}</p>}
        {phoneDigits && (
          <a
            href={`tel:+91${phoneDigits}`}
            className="mt-1 inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#450D20] hover:text-[#A6192E]"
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
    <div className="flex h-full flex-col justify-between rounded-[24px] border border-[#E5DDDF] bg-white p-6 shadow-xs sm:p-7">
      <div>
        <div className="border-b border-[#E5DDDF] pb-4">
          <h3 className="text-xl font-bold tracking-tight text-[#171417]">{spec.title}</h3>
          <p className="mt-0.5 text-sm text-[#625960]">{spec.sub}</p>
        </div>

        <div className="mt-5 space-y-5">
          {spec.groups.map((g) => (
            <div key={g.h}>
              <h4 className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#625960] uppercase">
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

      <footer className="mt-6 flex items-center justify-between border-t border-[#E5DDDF]/70 pt-3 text-xs font-medium text-[#625960]">
        <span>Tech Fest 2027</span>
        <span className="tabular-nums">{folio}</span>
      </footer>
    </div>
  )
}

export function TeamSection() {
  const motionOn = useMotionEnabled()
  const sectionRef = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [autoTurn, setAutoTurn] = useState(true)
  const [inView, setInView] = useState(false)
  const [pausedByHover, setPausedByHover] = useState(false)

  const current = TEAM_SECTIONS[index] ?? TEAM_SECTIONS[0]
  const effectiveAuto = motionOn && autoTurn && inView && !pausedByHover

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting))
      },
      { threshold: 0.25 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!effectiveAuto) return
    const id = window.setInterval(() => {
      setDirection(1)
      setIndex((i) => (i + 1) % TEAM_SECTIONS.length)
    }, 6500)
    return () => window.clearInterval(id)
  }, [effectiveAuto])

  const jumpTo = (target: number) => {
    setAutoTurn(false)
    setDirection(target >= index ? 1 : -1)
    setIndex((target + TEAM_SECTIONS.length) % TEAM_SECTIONS.length)
  }

  return (
    <section
      id="team"
      ref={sectionRef}
      aria-labelledby="team-heading"
      onMouseEnter={() => setPausedByHover(true)}
      onMouseLeave={() => setPausedByHover(false)}
      onFocusCapture={() => setAutoTurn(false)}
      className="border-t border-[#E5DDDF] bg-white px-4 py-20 sm:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-[1280px]">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">
              Directory
            </p>
            <h2
              id="team-heading"
              className="mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417]"
            >
              Team Behind the Fest
            </h2>
            <p className="mt-2 max-w-xl text-base text-[#625960]">
              Leadership, faculty, and department student coordinators. Tap any phone number to call.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ButtonGroup aria-label="Team directory navigation" size="lg">
              <ButtonGroupItem aria-label="Previous team section" onClick={() => jumpTo(index - 1)}>
                <ArrowLeft aria-hidden="true" className="size-4" />
              </ButtonGroupItem>
              <ButtonGroupSeparator />
              <ButtonGroupItem aria-label="Next team section" onClick={() => jumpTo(index + 1)}>
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonGroupItem>
            </ButtonGroup>

            {motionOn && (
              <button
                type="button"
                aria-pressed={autoTurn}
                onClick={() => setAutoTurn((a) => !a)}
                className={cn(
                  'inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                  autoTurn
                    ? 'border-[#A6192E]/40 bg-[#F7E9EC] text-[#450D20]'
                    : 'border-[#E5DDDF] bg-[#FAF8F5] text-[#625960] hover:text-[#171417]',
                )}
              >
                {autoTurn ? (
                  <Pause aria-hidden="true" className="size-4" />
                ) : (
                  <Play aria-hidden="true" className="size-4" />
                )}
                <span>Auto-turn: {autoTurn ? 'on' : 'off'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Direct group jump chips */}
        <div
          role="tablist"
          aria-label="Team groups"
          className="mt-7 flex flex-wrap items-center gap-2"
        >
          {TEAM_SECTIONS.map((sec, i) => {
            const active = i === index
            return (
              <button
                key={sec.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => jumpTo(i)}
                className={cn(
                  'inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition-colors',
                  active
                    ? 'border-[#A6192E] bg-[#A6192E] text-white'
                    : 'border-[#E5DDDF] bg-[#FAF8F5] text-[#171417] hover:border-[#A6192E]/35 hover:bg-[#F7E9EC]',
                )}
              >
                {sec.chip}
              </button>
            )
          })}
        </div>

        <p aria-live="polite" className="sr-only">
          Showing {current.chip} page
        </p>

        {/* Open typographic spread (photo-free) */}
        <div className="mt-8" style={{ perspective: '1600px' }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.key}
              initial={
                motionOn
                  ? { opacity: 0, rotateY: direction > 0 ? 12 : -12 }
                  : { opacity: 1 }
              }
              animate={{ opacity: 1, rotateY: 0 }}
              exit={
                motionOn
                  ? { opacity: 0, rotateY: direction > 0 ? -12 : 12 }
                  : { opacity: 1 }
              }
              transition={{ duration: motionOn ? 0.28 : 0, ease: [0.23, 1, 0.32, 1] }}
              className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6"
            >
              <BookPage spec={current.left} folio={String(index * 2 + 1).padStart(2, '0')} />
              <BookPage spec={current.right} folio={String(index * 2 + 2).padStart(2, '0')} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
