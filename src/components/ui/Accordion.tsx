import { ChevronDown } from 'lucide-react'
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

export interface AccordionEntry {
  value: string
  question: string
  answer: string
}

export interface AccordionProps {
  items: readonly AccordionEntry[]
  defaultOpen?: string[]
  className?: string
}

export function Accordion({ items, defaultOpen = [], className = '' }: AccordionProps) {
  const fx = useFxMode()

  if (fx === 'full') {
    return (
      <GlassAccordion
        variant="tiles"
        defaultValue={defaultOpen}
        multiple
        className={cn('w-full', className)}
      >
        {items.map((item) => (
          <GlassAccordionItem key={item.value} value={item.value}>
            <GlassAccordionTrigger>{item.question}</GlassAccordionTrigger>
            <GlassAccordionContent>
              <p className="text-[15px] leading-relaxed text-[#423A40]">{item.answer}</p>
            </GlassAccordionContent>
          </GlassAccordionItem>
        ))}
      </GlassAccordion>
    )
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {items.map((item) => (
        <details
          key={item.value}
          open={defaultOpen.includes(item.value)}
          className="group rounded-2xl border border-[#E5DDDF] bg-white p-5 transition-colors open:border-[#A6192E]/35"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[#171417] [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-5 shrink-0 text-[#A6192E] transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <p className="mt-3 text-[15px] leading-relaxed text-[#625960]">{item.answer}</p>
        </details>
      ))}
    </div>
  )
}
