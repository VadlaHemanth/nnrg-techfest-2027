import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Calendar,
  GripHorizontal,
  IndianRupee,
  Users,
} from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { ButtonGroup, ButtonGroupItem, ButtonGroupSeparator } from '@/components/ui/ButtonGroup'
import { DEPARTMENTS, getDepartment } from '@/data/departments'
import { EVENT_DETAILS_FALLBACK_NOTE, getEventsByDept, posterUrl } from '@/data/events'
import { useMotionEnabled } from '@/state/motion'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

export function DepartmentDeckPage() {
  const { deptId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const motionOn = useMotionEnabled()
  const { ids: savedIds } = useSaved()

  const dept = getDepartment(deptId) ?? DEPARTMENTS[0]
  const events = getEventsByDept(dept.id)
  const [state, setState] = useState<{ deptId: string; index: number }>({
    deptId: dept.id,
    index: 0,
  })
  const index = state.deptId === dept.id ? state.index % Math.max(1, events.length) : 0
  const setDeckIndex = (updater: (prev: number) => number) => {
    setState((prev) => {
      const base = prev.deptId === dept.id ? prev.index : 0
      return { deptId: dept.id, index: updater(base) }
    })
  }
  const deckRef = useRef<HTMLDivElement>(null)
  const dragDistanceRef = useRef(0)
  const [tossing, setTossing] = useState(false)

  const dragX = useMotionValue(0)
  const dragRotate = useTransform(dragX, [-260, 0, 260], [-10.4, 0, 10.4])
  const tossY = useMotionValue(0)

  const current = events[index] ?? events[0]
  const next1 = events.length > 1 ? events[(index + 1) % events.length] : null
  const next2 = events.length > 2 ? events[(index + 2) % events.length] : null

  const goNext = () => {
    if (events.length <= 1) return
    setDeckIndex((i) => (i + 1) % events.length)
  }

  const goPrev = () => {
    if (events.length <= 1) return
    setDeckIndex((i) => (i - 1 + events.length) % events.length)
  }

  // Keyboard arrow support when focus is inside the deck region
  useEffect(() => {
    const el = deckRef.current
    if (!el) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (events.length > 1) setDeckIndex((i) => (i + 1) % events.length)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (events.length > 1) setDeckIndex((i) => (i - 1 + events.length) % events.length)
      }
    }
    el.addEventListener('keydown', onKeyDown)
    return () => el.removeEventListener('keydown', onKeyDown)
  })

  const handleHorizontalDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -100 || info.velocity.x < -500) {
      goNext()
    } else if (info.offset.x > 100 || info.velocity.x > 500) {
      goPrev()
    }
    setTimeout(() => {
      dragDistanceRef.current = 0
    }, 60)
  }

  const handleTossEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setTossing(false)
    // Always spring back to rest with a single believable bounce — never dismiss or delete!
    if (info.offset.y < -30) {
      tossY.set(-Math.min(110, Math.abs(info.offset.y)))
    }
  }

  const guardClick = (e: React.MouseEvent) => {
    if (dragDistanceRef.current > 6) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const isSaved = current ? savedIds.includes(current.id) : false

  return (
    <div className="nnrg-gallery-bg flex min-h-screen flex-col pt-[76px]">
      <main id="main" className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* Top breadcrumb & dept switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/#departments"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E5DDDF] bg-white px-4 text-sm font-medium text-[#171417] hover:border-[#A6192E]/40"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Departments
            </Link>
            <Button asChild size="lg">
              <Link to={`/events?dept=${dept.id}`}>View as list</Link>
            </Button>
          </div>

          <div
            role="navigation"
            aria-label="Switch department deck"
            className="flex flex-wrap items-center gap-1.5"
          >
            {DEPARTMENTS.map((d) => {
              const active = d.id === dept.id
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => navigate(`/departments/${d.id}`)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors',
                    active
                      ? 'border-[#A6192E] bg-[#A6192E] text-white'
                      : 'border-[#E5DDDF] bg-white text-[#171417] hover:border-[#A6192E]/40 hover:bg-[#F7E9EC]',
                  )}
                >
                  <DeptIcon dept={d.icon} className="size-3.5" />
                  <span>{d.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-8 grid items-center gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
          {/* Left editorial summary */}
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5DDDF] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#450D20]">
              <DeptIcon dept={dept.icon} className="size-4 text-[#A6192E]" />
              <span>{dept.name}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{events.length} events</span>
            </div>
            <h1 className="mt-4 text-[clamp(32px,4.5vw,56px)] leading-[1.04] font-bold tracking-[-0.025em] text-[#171417]">
              {dept.fullName}
            </h1>
            <p className="mt-3 max-w-md text-base leading-relaxed text-[#625960]">
              {dept.description} Drag the front card left or right, use the arrow keys, or toss the
              top handle for a closer bounce.
            </p>

            {/* Accessible prev/next ButtonGroup */}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <ButtonGroup aria-label="Deck navigation" size="lg">
                <ButtonGroupItem aria-label="Previous event" onClick={goPrev}>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  <span className="sr-only sm:not-sr-only">Prev</span>
                </ButtonGroupItem>
                <ButtonGroupSeparator />
                <ButtonGroupItem aria-label="Next event" onClick={goNext}>
                  <span className="sr-only sm:not-sr-only">Next</span>
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonGroupItem>
              </ButtonGroup>

              <p
                aria-live="polite"
                className="text-sm font-semibold tabular-nums text-[#450D20]"
              >
                {index + 1} / {events.length}
              </p>
            </div>
          </div>

          {/* Right interactive card deck */}
          <div
            ref={deckRef}
            role="region"
            aria-roledescription="carousel"
            aria-label={`${dept.fullName} events deck`}
            className="relative mx-auto w-full max-w-[440px] py-4"
          >
            {/* Offset back card 2 */}
            {next2 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-8 bottom-0 translate-x-6 translate-y-4 rotate-[3.5deg] rounded-[28px] border border-[#E5DDDF] bg-[#F2ECEE]/90 shadow-sm"
              />
            )}
            {/* Offset back card 1 */}
            {next1 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 top-6 bottom-2 translate-x-3 translate-y-2 rotate-[1.8deg] rounded-[28px] border border-[#E5DDDF] bg-white/95 shadow-md"
              />
            )}

            {/* Front active interactive card */}
            {current && (
              <motion.article
                key={current.id}
                drag={motionOn ? 'x' : false}
                dragSnapToOrigin
                dragElastic={0.45}
                onDragStart={() => {
                  dragDistanceRef.current = 0
                }}
                onDrag={(_, info) => {
                  dragDistanceRef.current = Math.max(
                    dragDistanceRef.current,
                    Math.hypot(info.offset.x, info.offset.y),
                  )
                }}
                onDragEnd={handleHorizontalDragEnd}
                initial={motionOn ? { opacity: 0.85, scale: 0.96, y: 12 } : false}
                animate={{ opacity: 1, scale: 1, y: tossing ? undefined : 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                style={
                  motionOn
                    ? { x: dragX, y: tossY, rotate: dragRotate, touchAction: 'pan-y' }
                    : undefined
                }
                className="relative overflow-hidden rounded-[28px] border border-[#E5DDDF] bg-white shadow-[0_22px_50px_rgba(17,14,18,0.14)]"
              >
                {/* Upward toss grip handle (drops back with one bounce, never deletes) */}
                {motionOn && (
                  <motion.div
                    drag="y"
                    dragConstraints={{ top: -110, bottom: 0 }}
                    dragSnapToOrigin
                    dragElastic={{ top: 0.55, bottom: 0 }}
                    onDragStart={() => setTossing(true)}
                    onDrag={(_, info) => {
                      tossY.set(Math.min(0, info.offset.y))
                    }}
                    onDragEnd={handleTossEnd}
                    transition={{ type: 'spring', stiffness: 380, damping: 20, mass: 0.9 }}
                    aria-label="Card toss handle"
                    style={{ touchAction: 'none' }}
                    className="flex h-8 cursor-grab items-center justify-center bg-[#FAF8F5] text-[#625960] active:cursor-grabbing"
                  >
                    <GripHorizontal aria-hidden="true" className="size-5" />
                  </motion.div>
                )}

                <Link
                  to={`/events/${current.id}`}
                  state={{ background: location }}
                  onClick={guardClick}
                  className="block aspect-[4/3] w-full overflow-hidden bg-[#110E12]"
                >
                  <img
                    src={posterUrl(current.poster, 640)}
                    alt={`${current.name}, ${dept.fullName} poster`}
                    className="h-full w-full object-contain"
                    draggable={false}
                  />
                </Link>

                <div className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-wider text-[#A6192E] uppercase">
                        {dept.fullName}
                      </p>
                      <h2 className="mt-1 text-2xl leading-tight font-bold text-[#171417]">
                        {current.name}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const saved = toggleSavedEvent(current.id)
                        notifyBookmark(current.name, saved, current.id)
                      }}
                      aria-label={
                        isSaved ? `Remove ${current.name} from saved` : `Save ${current.name}`
                      }
                      aria-pressed={isSaved}
                      className={cn(
                        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors',
                        isSaved
                          ? 'border-[#A6192E]/40 bg-[#F7E9EC] text-[#A6192E]'
                          : 'border-[#E5DDDF] bg-[#FAF8F5] text-[#171417] hover:border-[#A6192E]/35',
                      )}
                    >
                      <Bookmark
                        aria-hidden="true"
                        className={cn('size-5', isSaved && 'fill-current')}
                      />
                    </button>
                  </div>

                  {/* Verified metadata only */}
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-[#423A40]">
                    {current.fee && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] px-3 py-1 ring-1 ring-[#E5DDDF]">
                        <IndianRupee aria-hidden="true" className="size-3.5 text-[#A6192E]" />
                        {current.fee}
                      </span>
                    )}
                    {current.team && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] px-3 py-1 ring-1 ring-[#E5DDDF]">
                        <Users aria-hidden="true" className="size-3.5 text-[#A6192E]" />
                        {current.team}
                      </span>
                    )}
                    {current.date && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] px-3 py-1 ring-1 ring-[#E5DDDF]">
                        <Calendar aria-hidden="true" className="size-3.5 text-[#A6192E]" />
                        {current.date}
                      </span>
                    )}
                    {!current.fee && !current.team && !current.date && (
                      <p className="text-xs text-[#625960]">{EVENT_DETAILS_FALLBACK_NOTE}</p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <Button
                      asChild
                      size="lg"
                      tone="cherry"
                      icon={<ArrowUpRight className="size-4" />}
                      iconPosition="end"
                      className="flex-1"
                    >
                      <a
                        href={current.registerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={guardClick}
                      >
                        Register
                      </a>
                    </Button>
                    <Button asChild size="lg" className="flex-1">
                      <Link
                        to={`/events/${current.id}`}
                        state={{ background: location }}
                        onClick={guardClick}
                      >
                        Details
                      </Link>
                    </Button>
                  </div>
                </div>
              </motion.article>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
