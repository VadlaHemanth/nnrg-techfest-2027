import { SITE } from '@/data/site'

export function HowToRegisterSection() {
  return (
    <section
      id="how"
      aria-labelledby="how-heading"
      className="border-t border-[#E5DDDF] bg-white px-4 py-20 sm:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-[1280px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase">
            {SITE.howToRegister.eyebrow}
          </p>
          <h2
            id="how-heading"
            className="mt-2 text-[clamp(30px,4vw,48px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417]"
          >
            {SITE.howToRegister.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#625960]">{SITE.howToRegister.sub}</p>
        </div>

        <ol className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SITE.howToRegister.steps.map((step) => (
            <li
              key={step.num}
              className="flex flex-col justify-between rounded-[24px] border border-[#E5DDDF] bg-[#FAF8F5] p-6"
            >
              <div>
                <span className="font-mono text-sm font-semibold tracking-wider text-[#A6192E] tabular-nums">
                  {step.num}
                </span>
                <h3 className="mt-3 text-xl font-bold tracking-tight text-[#171417]">
                  {step.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#625960]">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 rounded-2xl border border-[#E5DDDF] bg-[#F7E9EC]/65 px-5 py-4 text-sm leading-relaxed text-[#450D20]">
          <strong className="font-semibold">Payment verification &amp; retry:</strong> Faculty check
          your Transaction ID (UTR). After that, the WhatsApp coordinator sends you the group link,
          or a message with the reason if the registration was rejected. If the payment details were
          wrong, you can register again with the correct payment.
        </div>
      </div>
    </section>
  )
}
