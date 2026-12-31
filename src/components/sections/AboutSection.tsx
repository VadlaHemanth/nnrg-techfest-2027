import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { PreviewCard } from '@/components/ui/PreviewCard'
import { Tabs } from '@/components/ui/Tabs'
import { SITE } from '@/data/site'
import { useHydrated } from '@/lib/glassReady'
import { useMotionEnabled } from '@/state/motion'
import { cn } from '@/lib/utils'

type ChapterId = (typeof SITE.about.chapters)[number]['id']

const LazyAboutChapterMotion = lazy(() =>
  import('./AboutChapterMotion').then((m) => ({ default: m.AboutChapterMotion })),
)

/** Distinct GPU focal zones on the full-bleed campus backdrop per chapter,
 *  keeping the NNRG building facade & glass front framed high rather than road. */
const CHAPTER_FOCAL: Record<ChapterId, string> = {
  institution: 'translate3d(0%, 0%, 0) scale(1.05)',
  culture: 'translate3d(-2.2%, 1.4%, 0) scale(1.12)',
  experience: 'translate3d(2.2%, 0.8%, 0) scale(1.14)',
}

export function AboutSection() {
  const hydrated = useHydrated()
  const motionOn = useMotionEnabled()
  const sectionRef = useRef<HTMLElement>(null)
  const [chapterId, setChapterId] = useState<ChapterId>('institution')
  const [nearView, setNearView] = useState(false)
  const [switched, setSwitched] = useState(false)
  const enableMotion = hydrated && motionOn && (nearView || switched)
  const chapterIndex = Math.max(
    0,
    SITE.about.chapters.findIndex((c) => c.id === chapterId),
  )
  const chapter = SITE.about.chapters[chapterIndex] ?? SITE.about.chapters[0]
  const indexLabel = `${String(chapterIndex + 1).padStart(2, '0')} / ${String(SITE.about.chapters.length).padStart(2, '0')}`

  // Pre-warm AboutChapterMotion ahead of visibility so hero startup pays 0 KB
  // while first click/scroll into About never hitches.
  useEffect(() => {
    if (!hydrated || !motionOn || nearView) return
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNearView(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNearView(true)
          io.disconnect()
        }
      },
      { rootMargin: '700px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hydrated, motionOn, nearView])

  // Re-sample the floating Liquid Glass stage cleanly as the campus backdrop glides into its new focal zone
  // (zero continuous `live` repaint overhead on mobile).
  useEffect(() => {
    if (!motionOn || !switched) return
    const root = sectionRef.current
    if (!root) return
    const remeasure = () => {
      root.querySelectorAll('[data-glass-host]').forEach((host) => {
        host.dispatchEvent(new Event('glass-measure'))
      })
    }
    const mid = window.setTimeout(remeasure, 460)
    const end = window.setTimeout(remeasure, 960)
    return () => {
      window.clearTimeout(mid)
      window.clearTimeout(end)
    }
  }, [chapterId, motionOn, switched])

  const staticCopy = (
    <div>
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center rounded-full bg-[#A6192E]/12 px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-[#A6192E] uppercase tabular-nums dark:bg-[#FF5367]/18 dark:text-[#FFD6DC]">
          {indexLabel} · {chapter.label}
        </span>
        <span aria-hidden="true" className="h-px flex-1 bg-[#450D20]/15 dark:bg-white/14" />
      </div>
      <h3 className="mt-4 text-[clamp(22px,2.4vw,30px)] leading-[1.15] font-bold tracking-[-0.02em] text-[#171417] dark:text-[#F8F3F5]">
        {chapter.heading}
      </h3>
      <p className="mt-3.5 text-base leading-relaxed text-[#2D262B] dark:text-[#EDE2E7]">
        {chapter.body}
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-[#524950] dark:text-[#D2C1C8]">
        {chapter.detail}
      </p>
    </div>
  )

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-labelledby="about-heading"
      data-about-stage="focus-shift"
      data-about-chapter={chapterId}
      className="nnrg-defer-paint nnrg-about-stage relative overflow-hidden border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-28 lg:px-8 dark:border-white/10"
    >
      {/* Full-bleed NNRG campus photography with GPU focus-shift per chapter */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <picture className="block h-full w-full">
          <source media="(max-width: 700px)" type="image/avif" srcSet="/media/about-m.avif" />
          <source media="(max-width: 700px)" srcSet="/media/about-m.webp" />
          <source type="image/avif" srcSet="/media/about-d.avif" />
          <img
            src="/media/about-d.webp"
            alt="NNRG Integrated Campus and the tree-lined approach to the main building"
            loading="lazy"
            decoding="async"
            width={1216}
            height={684}
            data-about-backdrop={chapterId}
            onLoad={() => {
              sectionRef.current?.querySelectorAll('[data-glass-host]').forEach((host) => {
                host.dispatchEvent(new Event('glass-measure'))
              })
            }}
            className={cn(
              'nnrg-about-photo h-full w-full object-cover',
              motionOn && 'nnrg-about-photo-motion',
            )}
            style={motionOn ? { transform: CHAPTER_FOCAL[chapterId] } : undefined}
          />
        </picture>
        <div className="nnrg-about-scrim absolute inset-0" />
      </div>

      {/* Floating editorial header + Liquid Glass interactive stage */}
      <div className="relative z-10 mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
            {SITE.about.eyebrow}
          </p>
          <h2
            id="about-heading"
            className="mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]"
          >
            {SITE.about.title}
          </h2>
          <p className="mt-3.5 max-w-xl text-base leading-relaxed text-[#2D262B] dark:text-[#E5D7DD]">
            {SITE.about.body}
          </p>

          <div className="mt-7 min-w-0">
            <Tabs
              aria-label="About chapters"
              size="lg"
              deferUntilVisible
              value={chapterId}
              onValueChange={(next) => {
                setSwitched(true)
                setChapterId(next)
              }}
              options={SITE.about.chapters.map((c) => ({
                value: c.id,
                label: c.id === 'culture' ? 'Culture' : c.id === 'experience' ? 'Festival' : c.label,
              }))}
            />
          </div>
        </div>

        <div className="min-w-0">
          <PreviewCard
            surface="hybrid"
            tintAmount="default"
            deferUntilVisible
            className="nnrg-about-glass-card rounded-[28px] p-6 sm:p-8 lg:p-9"
          >
            {enableMotion ? (
              <Suspense fallback={staticCopy}>
                <LazyAboutChapterMotion
                  chapter={{
                    id: chapter.id,
                    indexLabel,
                    label: chapter.label,
                    heading: chapter.heading,
                    body: chapter.body,
                    detail: chapter.detail,
                  }}
                />
              </Suspense>
            ) : (
              staticCopy
            )}
          </PreviewCard>
        </div>
      </div>
    </section>
  )
}
