import { useState } from 'react'
import { PreviewCard } from '@/components/ui/PreviewCard'
import { Tabs } from '@/components/ui/Tabs'
import { SITE } from '@/data/site'

type ChapterId = (typeof SITE.about.chapters)[number]['id']

export function AboutSection() {
  const [chapterId, setChapterId] = useState<ChapterId>('institution')
  const chapter = SITE.about.chapters.find((c) => c.id === chapterId) ?? SITE.about.chapters[0]

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="nnrg-defer-paint nnrg-gallery-bg border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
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
          <p className="mt-3 max-w-xl text-base leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
            {SITE.about.body}
          </p>

          <div className="mt-6 min-w-0">
            <Tabs
              aria-label="About chapters"
              size="lg"
              deferUntilVisible
              value={chapterId}
              onValueChange={setChapterId}
              options={SITE.about.chapters.map((c) => ({
                value: c.id,
                label: c.id === 'culture' ? 'Culture' : c.id === 'experience' ? 'Festival' : c.label,
              }))}
            />
          </div>

          <div className="mt-6">
            <PreviewCard surface="hybrid" deferUntilVisible className="rounded-[24px] p-6 sm:p-7">
              <h3 className="text-2xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">
                {chapter.heading}
              </h3>
              <p className="mt-3 text-base leading-relaxed text-[#423A40] dark:text-[#E2D4DA]">
                {chapter.body}
              </p>
              <p className="mt-3 text-[15px] leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
                {chapter.detail}
              </p>
            </PreviewCard>
          </div>
        </div>

        <picture className="block overflow-hidden rounded-[24px]">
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
            className="aspect-video w-full object-cover object-center max-[700px]:aspect-[9/16]"
          />
        </picture>
      </div>
    </section>
  )
}
