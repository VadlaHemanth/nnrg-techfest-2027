import { lazy, Suspense, useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassAccordionBundle = lazy(() =>
  import('@/components/liquid-glass/glass-accordion').then((m) => ({
    default: function GlassAccordionImpl({
      items,
      defaultOpen,
    }: {
      items: readonly AccordionEntry[]
      defaultOpen: string[]
    }) {
      return (
        <m.GlassAccordion variant="tiles" defaultValue={defaultOpen} multiple className="w-full">
          {items.map((item) => (
            <m.GlassAccordionItem key={item.value} value={item.value}>
              <m.GlassAccordionTrigger>{item.question}</m.GlassAccordionTrigger>
              <m.GlassAccordionContent>
                <p className="text-[15px] leading-relaxed text-[#423A40] dark:text-[#E8DCE1]">{item.answer}</p>
              </m.GlassAccordionContent>
            </m.GlassAccordionItem>
          ))}
        </m.GlassAccordion>
      )
    },
  })),
)

export interface AccordionEntry {
  value: string
  question: string
  answer: string
}

export interface AccordionProps {
  items: readonly AccordionEntry[]
  defaultOpen?: string[]
  deferUntilVisible?: boolean
  className?: string
}

export function Accordion({
  items,
  defaultOpen = [],
  deferUntilVisible = false,
  className = '',
}: AccordionProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const glassActive = useGlassActive({ deferUntilVisible, targetRef: wrapRef })

  const fallback = (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <details
          key={item.value}
          open={defaultOpen.includes(item.value)}
          className="nnrg-glass-panel group rounded-2xl p-5 transition-colors open:border-[#A6192E]/45 dark:open:border-[#FF5367]/45"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[#171417] dark:text-[#F8F3F5] [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-5 shrink-0 text-[#A6192E] transition-transform duration-200 group-open:rotate-180 dark:text-[#FF5367]"
            />
          </summary>
          <p className="mt-3 text-[15px] leading-relaxed text-[#625960] dark:text-[#D9CBD1]">{item.answer}</p>
        </details>
      ))}
    </div>
  )

  return (
    <div ref={wrapRef} className={cn('w-full', className)}>
      {!glassActive ? (
        fallback
      ) : (
        <Suspense fallback={fallback}>
          <LazyGlassAccordionBundle items={items} defaultOpen={defaultOpen} />
        </Suspense>
      )}
    </div>
  )
}
