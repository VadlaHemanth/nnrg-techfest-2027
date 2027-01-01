import { useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { glassModule, useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const useGlassAccordionBundle = glassModule(() =>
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
  const GlassAccordionBundle = useGlassAccordionBundle(glassActive)?.default

  const fallback = (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <details
          key={item.value}
          open={defaultOpen.includes(item.value)}
          className="nnrg-glass-panel group rounded-2xl p-5 transition-colors open:border-crimson/45 dark:open:border-ruby-fx/45"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[#171417] dark:text-[#F8F3F5] [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-5 shrink-0 text-crimson transition-transform duration-200 group-open:rotate-180 dark:text-ruby-fx"
            />
          </summary>
          <p className="mt-3 text-[15px] leading-relaxed text-[#625960] dark:text-[#D9CBD1]">{item.answer}</p>
        </details>
      ))}
    </div>
  )

  return (
    <div ref={wrapRef} className={cn('w-full', className)}>
      {!GlassAccordionBundle ? (
        fallback
      ) : (
        <GlassAccordionBundle items={items} defaultOpen={defaultOpen} />
      )}
    </div>
  )
}
