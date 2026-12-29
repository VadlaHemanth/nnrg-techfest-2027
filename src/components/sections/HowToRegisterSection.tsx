import { SITE } from '@/data/site'

export function HowToRegisterSection() {
  return (
    <section
      id="how"
      aria-labelledby="how-heading"
      className="nnrg-defer-paint nnrg-section-glass border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <div className="mx-auto max-w-[1280px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
            {SITE.howToRegister.eyebrow}
          </p>
          <h2
            id="how-heading"
            className="mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]"
          >
            {SITE.howToRegister.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
            {SITE.howToRegister.sub}
          </p>
        </div>

        <ol className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SITE.howToRegister.steps.map((step) => (
            <li
              key={step.num}
              className="border-t border-[var(--hairline)] pt-5"
            >
              <div>
                <span className="text-lg font-semibold tabular-nums text-[#A6192E] dark:text-[#FF8C9A]">
                  {step.num}
                </span>
                <h3 className="mt-3 text-xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">
                  {step.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 max-w-3xl border-l-2 border-[#A6192E] pl-5 text-sm leading-relaxed text-[#450D20] dark:text-[#F3E6EB]">
          <strong className="font-semibold text-[#171417] dark:text-white">
            Payment verification &amp; retry:
          </strong>{' '}
          Faculty check your Transaction ID (UTR). After that, the WhatsApp coordinator sends you
          the group link, or a message with the reason if the registration was rejected. If the
          payment details were wrong, you can register again with the correct payment.
        </div>
      </div>
    </section>
  )
}
