import { useState } from 'react'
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
      className="border-t border-[#E5DDDF] bg-[#FAF8F5] px-4 py-20 sm:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">
            {SITE.about.eyebrow}
          </p>
          <h2
            id="about-heading"
            className="mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417]"
          >
            {SITE.about.title}
          </h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-[#625960]">
            {SITE.about.body}
          </p>

          <div className="mt-7 overflow-x-auto pb-1">
            <Tabs
              aria-label="About chapters"
              size="lg"
              value={chapterId}
              onValueChange={setChapterId}
              options={SITE.about.chapters.map((c) => ({
                value: c.id,
                label: c.label,
              }))}
            />
          </div>

          <article className="mt-6 rounded-[24px] border border-[#E5DDDF] bg-white p-6 shadow-xs sm:p-7">
            <h3 className="text-2xl font-bold tracking-tight text-[#171417]">{chapter.heading}</h3>
            <p className="mt-3 text-base leading-relaxed text-[#423A40]">{chapter.body}</p>
            <p className="mt-3 text-[15px] leading-relaxed text-[#625960]">{chapter.detail}</p>
          </article>
        </div>

        <div className="overflow-hidden rounded-[28px] border border-[#E5DDDF] bg-white shadow-sm">
          <img
            src="/media/portico-d-1920.webp"
            srcSet="/media/portico-d-1920.avif 1920w"
            alt="NNRG Integrated Campus four-column main entrance portico"
            loading="lazy"
            decoding="async"
            className="aspect-[16/10] w-full object-cover object-center"
          />
        </div>
      </div>
    </section>
  )
}
