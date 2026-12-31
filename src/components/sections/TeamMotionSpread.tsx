import type { CSSProperties } from 'react'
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

function countPeople(spec: TeamPageSpec): number {
  return spec.groups.reduce((sum, group) => sum + group.people.length, 0)
}

type TeamCardStyle = CSSProperties & {
  '--team-dir': -1 | 1
  '--team-order-mobile': number
  '--team-order-desktop': number
}

function TeamCard({
  p,
  side,
  columnIndex,
  domIndex,
  leftCount,
  rightCount,
}: {
  p: TeamPerson
  side: 'left' | 'right'
  columnIndex: number
  domIndex: number
  leftCount: number
  rightCount: number
}) {
  const isTba = !p.name
  const phoneDigits = cleanPhone(p.phone)
  // Desktop lands row by row, alternating columns; mobile follows stacked reading order.
  const desktopOrder =
    side === 'left'
      ? columnIndex + Math.min(columnIndex, rightCount)
      : columnIndex + Math.min(columnIndex + 1, leftCount)

  return (
    <li
      data-team-card=""
      data-team-side={side}
      style={
        {
          '--team-dir': side === 'left' ? -1 : 1,
          '--team-order-mobile': domIndex,
          '--team-order-desktop': desktopOrder,
        } as TeamCardStyle
      }
      className={cn(
        'nnrg-team-card flex items-center gap-3.5 rounded-2xl border p-3.5 transition-colors',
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

function BookPage({
  spec,
  folio,
  side,
  startIndex,
  leftCount,
  rightCount,
}: {
  spec: TeamPageSpec
  folio: string
  side: 'left' | 'right'
  startIndex: number
  leftCount: number
  rightCount: number
}) {
  let runningIndex = 0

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
                {g.people.map((p, i) => {
                  const columnIndex = runningIndex++
                  return (
                    <TeamCard
                      key={`${g.h}-${i}`}
                      p={p}
                      side={side}
                      columnIndex={columnIndex}
                      domIndex={startIndex + columnIndex}
                      leftCount={leftCount}
                      rightCount={rightCount}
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
    </div>
  )
}

export function TeamMotionSpread({
  sectionKey,
  left,
  right,
  leftFolio,
  rightFolio,
}: {
  sectionKey: string
  left: TeamPageSpec
  right: TeamPageSpec
  leftFolio: string
  rightFolio: string
}) {
  const leftCount = countPeople(left)
  const rightCount = countPeople(right)

  return (
    <div
      key={sectionKey}
      data-team-layout="magnetic-grid"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6"
    >
      <BookPage
        spec={left}
        folio={leftFolio}
        side="left"
        startIndex={0}
        leftCount={leftCount}
        rightCount={rightCount}
      />
      <BookPage
        spec={right}
        folio={rightFolio}
        side="right"
        startIndex={leftCount}
        leftCount={leftCount}
        rightCount={rightCount}
      />
    </div>
  )
}
