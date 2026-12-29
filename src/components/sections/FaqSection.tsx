import { Accordion } from '@/components/ui/Accordion'
import { FAQS } from '@/data/faq'

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-[#E5DDDF] bg-[#FAF8F5] px-4 py-20 sm:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">
            Good to know
          </p>
          <h2
            id="faq-heading"
            className="mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417]"
          >
            Questions
          </h2>
        </div>

        <div className="mt-10 rounded-[28px] border border-[#E5DDDF] bg-[#F2E9EC]/55 p-4 sm:p-6">
          <Accordion
            items={FAQS.map((f) => ({
              value: f.id,
              question: f.question,
              answer: f.answer,
            }))}
            defaultOpen={[FAQS[0].id]}
          />
        </div>
      </div>
    </section>
  )
}
