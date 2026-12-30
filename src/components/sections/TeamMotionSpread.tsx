import { motion, MotionConfig } from 'motion/react'
import { Phone } from 'lucide-react'
import type { TeamPageSpec, TeamPerson } from '@/data/types'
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

const CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 350,
  damping: 28,
  mass: 0.72,
}

const PAGE_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
  mass: 0.76,
}

function MotionPersonCard({
  p,
  cardIndex,
  direction,
  revealed,
}: {
  p: TeamPerson
  cardIndex: number
  direction: number
  revealed: boolean
}) {
  const isTba = !p.name
  const phoneDigits = cleanPhone(p.phone)
  const dir = direction >= 0 ? 1 : -1
  // Subtle fanned-stack starting offset (GPU transform + opacity only)
  const fanX = dir * (cardIndex % 2 === 0 ? -16 : 16) + dir * Math.min(cardIndex * 4, 16)
  const fanY = Math.max(-36, 18 - cardIndex * 10)
  const fanRotate = (cardIndex - 1.5) * 2.1 * dir

  return (
    <motion.li
      data-team-card=""
      initial={{ x: fanX, y: fanY, rotate: fanRotate, scale: 0.94, opacity: 0 }}
      animate={
        revealed
          ? { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }
          : { x: fanX, y: fanY, rotate: fanRotate, scale: 0.94, opacity: 0 }
      }
      transition={{ ...CARD_SPRING, delay: Math.min(cardIndex * 0.04, 0.24) }}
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
    </motion.li>
  )
}

function MotionBookPage({
  spec,
  folio,
  pageOffset,
  direction,
  revealed,
}: {
  spec: TeamPageSpec
  folio: string
  pageOffset: number
  direction: number
  revealed: boolean
}) {
  const dir = direction >= 0 ? 1 : -1
  let runningIndex = pageOffset

  return (
    <motion.div
      initial={{ x: dir * (pageOffset === 0 ? -14 : 14), y: 14, scale: 0.98, opacity: 0 }}
      animate={
        revealed
          ? { x: 0, y: 0, scale: 1, opacity: 1 }
          : { x: dir * (pageOffset === 0 ? -14 : 14), y: 14, scale: 0.98, opacity: 0 }
      }
      transition={{ ...PAGE_SPRING, delay: pageOffset === 0 ? 0 : 0.05 }}
      className="nnrg-glass-panel flex h-full flex-col justify-between rounded-[24px] p-6 sm:p-7"
    >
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
                {g.people.map((p, i) => {
                  const idx = runningIndex++
                  return (
                    <MotionPersonCard
                      key={`${g.h}-${i}`}
                      p={p}
                      cardIndex={idx}
                      direction={direction}
                      revealed={revealed}
                    />
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <footer className="mt-6 flex items-center justify-between border-t border-[#E5DDDF]/70 pt-3 text-xs font-medium text-[#625960] dark:border-white/10 dark:text-[#C7B7BE]">
        <span>Tech Fest 2027</span>
        <span className="tabular-nums">{folio}</span>
      </footer>
    </motion.div>
  )
}

export function TeamMotionSpread({
  sectionKey,
  left,
  right,
  leftFolio,
  rightFolio,
  direction,
  revealed,
}: {
  sectionKey: string
  left: TeamPageSpec
  right: TeamPageSpec
  leftFolio: string
  rightFolio: string
  direction: number
  revealed: boolean
}) {
  const leftCount = left.groups.reduce((sum, g) => sum + g.people.length, 0)

  return (
    <MotionConfig reducedMotion="user">
      <div
        key={sectionKey}
        data-team-layout="fanned-grid"
        className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6"
      >
        <MotionBookPage
          spec={left}
          folio={leftFolio}
          pageOffset={0}
          direction={direction}
          revealed={revealed}
        />
        <MotionBookPage
          spec={right}
          folio={rightFolio}
          pageOffset={leftCount}
          direction={direction}
          revealed={revealed}
        />
      </div>
    </MotionConfig>
  )
}
