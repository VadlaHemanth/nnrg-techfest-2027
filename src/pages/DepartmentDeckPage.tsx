import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowDown, ArrowLeft, ArrowUpRight, Bookmark, LayoutGrid, Layers } from 'lucide-react'
import { DeptIcon } from '@/components/icons/DeptIcons'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
import { DEPARTMENTS, getDepartment } from '@/data/departments'
import { getEventsByDept, posterUrl } from '@/data/events'
import { useMotionEnabled } from '@/state/motion'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

gsap.registerPlugin(ScrollTrigger, useGSAP)

type ViewMode = 'stack' | 'grid'

export function DepartmentDeckPage() {
  const { deptId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const motionOn = useMotionEnabled()
  const { ids: savedIds } = useSaved()

  const dept = getDepartment(deptId) ?? DEPARTMENTS[0]
  const events = getEventsByDept(dept.id)

  const [viewMode, setViewMode] = useState<ViewMode>('stack')
  const pageRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)
  const cueRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLUListElement>(null)
  const arrangedScrollYRef = useRef(0)

  const scrollToMode = (mode: ViewMode) => {
    setViewMode(mode)
    if (!motionOn) return
    if (mode === 'stack') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      const target = Math.max(arrangedScrollYRef.current, Math.round(window.innerHeight * 0.44))
      window.scrollTo({ top: target, behavior: 'smooth' })
    }
  }

  useGSAP(
    () => {
      const heading = headingRef.current
      const cue = cueRef.current
      const grid = gridRef.current
      if (!heading || !grid) return

      const cards = gsap.utils.toArray<HTMLElement>('[data-deck-card]', grid)
      if (!cards.length) return

      if (!motionOn) {
        gsap.set([heading, cue, ...cards].filter(Boolean), { clearProps: 'all' })
        return
      }

      const mm = gsap.matchMedia()

      // Desktop & Tablet: Big heading on left shrinks/glides up while stacked right-side cards deal out one by one into equal 16:9 grid
      mm.add('(min-width: 768px)', () => {
        const scrollDistance = Math.round(Math.max(320, window.innerHeight * 0.42))
        arrangedScrollYRef.current = scrollDistance

        const computeStackPose = (card: HTMLElement, idx: number, total: number) => {
          // Temporarily clear transforms to read true final grid position
          const prevTransform = card.style.transform
          card.style.transform = 'none'
          const gridRect = grid.getBoundingClientRect()
          const cardRect = card.getBoundingClientRect()
          card.style.transform = prevTransform

          const stackCenterX = gridRect.left + gridRect.width * 0.74
          const stackTopY = gridRect.top + 16

          const dx = stackCenterX - (cardRect.left + cardRect.width / 2) + Math.min(idx, 5) * 10
          const dy = stackTopY - cardRect.top + Math.min(idx, 5) * 9
          const rot = idx === 0 ? 0 : (idx % 2 === 0 ? 1 : -1) * Math.min(idx * 2.5, 8.5)
          const scl = Math.max(0.86, 1 - idx * 0.025)
          return {
            x: dx,
            y: dy,
            rotation: rot,
            scale: scl,
            opacity: idx < 4 ? 1 : 0.001,
            zIndex: total - idx,
          }
        }

        // Initial stacked pose (heading big beside stack)
        gsap.set(heading, {
          y: 52,
          scale: 1,
          transformOrigin: 'left top',
          force3D: true,
        })
        if (cue) gsap.set(cue, { autoAlpha: 1, y: 0 })

        cards.forEach((card, i) => {
          const pose = computeStackPose(card, i, cards.length)
          if (i > 0) card.setAttribute('inert', '')
          else card.removeAttribute('inert')
          gsap.set(card, {
            x: pose.x,
            y: pose.y,
            rotation: pose.rotation,
            scale: pose.scale,
            opacity: pose.opacity,
            zIndex: pose.zIndex,
            force3D: true,
          })
        })

        const tl = gsap.timeline({
          defaults: { ease: 'power3.out' },
          scrollTrigger: {
            trigger: pageRef.current,
            start: 'top top',
            end: `+=${scrollDistance}`,
            scrub: 0.65,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const fanned = self.progress > 0.35
              cards.forEach((card, i) => {
                if (i === 0) return
                if (fanned) card.removeAttribute('inert')
                else card.setAttribute('inert', '')
              })
              setViewMode(self.progress >= 0.62 ? 'grid' : 'stack')
            },
          },
        })

        // Heading gracefully shrinks & floats up to top position
        tl.to(heading, { y: 0, scale: 0.72, duration: 0.55, ease: 'power2.inOut' }, 0)
        if (cue) {
          tl.to(cue, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power1.out' }, 0)
        }

        // Cards emerge one by one out of the stack into uniform arranged 16:9 grid
        cards.forEach((card, i) => {
          const startAt = 0.08 + i * (0.48 / Math.max(1, cards.length - 1))
          tl.to(
            card,
            {
              x: 0,
              y: 0,
              rotation: 0,
              scale: 1,
              opacity: 1,
              zIndex: 1,
              duration: 0.42,
              ease: 'power3.out',
            },
            startAt,
          )
        })

        return () => {
          cards.forEach((card) => card.removeAttribute('inert'))
          gsap.set([heading, cue, ...cards].filter(Boolean), { clearProps: 'all' })
        }
      })

      // Mobile (< 768px): Clean compact header + staggered one-by-one card entrance on scroll
      mm.add('(max-width: 767px)', () => {
        gsap.set(heading, { clearProps: 'all' })
        if (cue) gsap.set(cue, { display: 'none' })
        cards.forEach((card, i) => {
          gsap.fromTo(
            card,
            { y: 32, scale: 0.96, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.48,
              delay: Math.min(i * 0.06, 0.24),
              ease: 'power3.out',
              scrollTrigger: {
                trigger: card,
                start: 'top 92%',
                once: true,
              },
            },
          )
        })
      })

      return () => mm.revert()
    },
    { scope: pageRef, dependencies: [dept.id, motionOn, events.length], revertOnUpdate: true },
  )

  return (
    <div ref={pageRef} className="nnrg-gallery-bg flex min-h-screen flex-col pt-[76px]">
      <main
        id="main"
        className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        {/* Top breadcrumb & Liquid Glass switchers */}
        <div className="relative z-20 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="lg" icon={<ArrowLeft className="size-4" />}>
              <Link to="/#departments">Departments</Link>
            </Button>

            {motionOn && (
              <div className="nnrg-glass-band hidden rounded-full p-1 md:inline-flex">
                <Tabs
                  aria-label="Card layout mode"
                  size="md"
                  surface="hybrid"
                  value={viewMode}
                  onValueChange={scrollToMode}
                  options={[
                    {
                      value: 'stack',
                      label: 'Stack',
                      icon: <Layers className="size-3.5" />,
                    },
                    {
                      value: 'grid',
                      label: 'Arrange Grid',
                      icon: <LayoutGrid className="size-3.5" />,
                    },
                  ]}
                />
              </div>
            )}
          </div>

          <div className="nnrg-scroll-fade-x overflow-x-auto no-scrollbar py-0.5">
            <div className="nnrg-glass-dock inline-flex max-w-full rounded-full p-1.5 shadow-sm">
              <Tabs
                aria-label="Switch department"
                size="lg"
                surface="hybrid"
                value={dept.id as string}
                onValueChange={(next) => {
                  if (next === 'all') {
                    navigate('/#departments')
                  } else {
                    window.scrollTo({ top: 0, behavior: 'auto' })
                    navigate(`/departments/${next}`)
                  }
                }}
                options={[
                  { value: 'all', label: 'All Events' },
                  ...DEPARTMENTS.map((d) => ({
                    value: d.id as string,
                    label: d.name,
                    icon: <DeptIcon dept={d.icon} className="size-3.5" />,
                  })),
                ]}
              />
            </div>
          </div>
        </div>

        {/* Dynamic Heading: big beside stack initially, glides up & shrinks into compact bar on scroll */}
        <div className="relative mt-6 min-h-[140px] md:min-h-[190px]">
          <div ref={headingRef} className="relative z-10 max-w-2xl will-change-transform">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5DDDF] bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[#450D20] backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-[#FFD6DC]">
              <DeptIcon dept={dept.icon} className="size-4 text-[#A6192E] dark:text-[#FF8C9A]" />
              <span>{dept.name}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{events.length} events</span>
            </div>

            <h1 className="mt-3 text-[clamp(34px,5.2vw,64px)] leading-[1.02] font-bold tracking-[-0.03em] text-[#171417] dark:text-[#F8F3F5]">
              {dept.fullName}
            </h1>

            <p className="mt-2.5 max-w-lg text-base leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
              {dept.description}
            </p>

            {motionOn && (
              <div ref={cueRef} className="mt-5 hidden md:block">
                <button
                  type="button"
                  onClick={() => scrollToMode('grid')}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E5DDDF] bg-white/80 px-4 py-2 text-xs font-semibold tracking-wider text-[#450D20] uppercase backdrop-blur-md transition-colors hover:border-[#A6192E]/40 dark:border-white/16 dark:bg-white/10 dark:text-[#FFD6DC] dark:hover:border-[#FF5367]/50"
                >
                  <span>Scroll to deal all {events.length} cards</span>
                  <ArrowDown aria-hidden="true" className="size-3.5 text-[#A6192E] dark:text-[#FF5367]" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* All Department Cards: stacked initially beside heading -> dealt out one by one into uniform 16:9 grid */}
        <ul
          ref={gridRef}
          aria-label={`${dept.fullName} events`}
          className={cn(
            'relative z-10 mt-6 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3',
            motionOn && 'md:pb-[42vh]',
          )}
        >
          {events.map((ev) => {
            const isSaved = savedIds.includes(ev.id)
            const metaText = [ev.fee, ev.team, ev.date].filter(Boolean).join(' · ')
            return (
              <li key={ev.id} data-deck-card className="h-full will-change-transform">
                <article className="nnrg-glass-panel group flex h-full flex-col overflow-hidden rounded-[24px] !bg-white/95 shadow-[0_18px_46px_rgba(0,0,0,0.42)] transition-shadow duration-200 dark:!bg-[#180c13]/96">
                  <Link
                    to={`/events/${ev.id}`}
                    state={{ background: location }}
                    className="relative block aspect-video w-full shrink-0 overflow-hidden bg-[#1a0d14]"
                  >
                    <img
                      src={posterUrl(ev.poster, 640)}
                      alt={`${ev.name}, ${dept.fullName} poster`}
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="eager"
                      decoding="async"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/30 to-transparent opacity-80"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-full bg-[#F7E9EC] px-2.5 py-0.5 text-xs font-semibold text-[#450D20] dark:bg-[#A6192E]/28 dark:text-[#FFD6DC]">
                          {dept.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = toggleSavedEvent(ev.id)
                            notifyBookmark(ev.name, next, ev.id)
                          }}
                          aria-label={isSaved ? `Remove ${ev.name} from saved` : `Save ${ev.name}`}
                          aria-pressed={isSaved}
                          className={cn(
                            'inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors',
                            isSaved
                              ? 'border-[#A6192E]/45 bg-[#F7E9EC] text-[#A6192E] dark:border-[#FF5367]/50 dark:bg-[#A6192E]/35 dark:text-[#FF8C9A]'
                              : 'border-[#E5DDDF] bg-[#FAF8F5] text-[#625960] hover:border-[#A6192E]/35 hover:text-[#171417] dark:border-white/16 dark:bg-white/8 dark:text-[#D5C6CC] dark:hover:border-white/30 dark:hover:text-white',
                          )}
                        >
                          <Bookmark
                            aria-hidden="true"
                            className={cn('size-4', isSaved && 'fill-current')}
                          />
                        </button>
                      </div>

                      <h2 className="mt-2.5 line-clamp-2 min-h-[3.1rem] text-lg leading-snug font-bold text-[#171417] dark:text-[#F8F3F5]">
                        <Link
                          to={`/events/${ev.id}`}
                          state={{ background: location }}
                          className="hover:text-[#A6192E] dark:hover:text-[#FF8C9A]"
                        >
                          {ev.name}
                        </Link>
                      </h2>

                      <p className="mt-1 min-h-[1.2rem] truncate text-xs font-medium text-[#625960] dark:text-[#C7B7BE]">
                        {metaText || 'Details on registration form'}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-[#E5DDDF]/70 pt-4 dark:border-white/10">
                      <Link
                        to={`/events/${ev.id}`}
                        state={{ background: location }}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[#E5DDDF] bg-[#FAF8F5]/90 px-4 text-sm font-medium text-[#171417] transition-colors hover:border-[#A6192E]/35 hover:bg-[#F7E9EC] dark:border-white/16 dark:bg-white/10 dark:text-[#F8F3F5] dark:hover:border-white/30 dark:hover:bg-white/16"
                      >
                        Details
                      </Link>
                      <a
                        href={ev.registerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-full bg-[#A6192E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#8e1427]"
                      >
                        Register
                        <ArrowUpRight aria-hidden="true" className="size-4" />
                      </a>
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      </main>
      <Footer />
    </div>
  )
}
