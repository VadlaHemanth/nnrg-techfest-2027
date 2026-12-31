import { Link } from 'react-router'
import { SITE } from '@/data/site'
import { useTheme } from '@/state/theme'
import { useHydrated } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

export function Footer() {
  const isDark = useTheme() === 'dark'
  const hydrated = useHydrated()

  return (
    <footer className="safe-bottom border-t border-[#E5DDDF] bg-[#FAF8F5] px-4 py-14 sm:px-6 lg:px-8 dark:border-white/10 dark:bg-[#090609]/95">
      <div className="mx-auto max-w-[1280px]">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
          <div>
            <Link
              to="/"
              className={cn(
                'inline-flex items-center rounded-md p-1.5 transition-colors',
                isDark
                  ? 'bg-[#0b0b0b] shadow-[0_2px_12px_rgba(0,0,0,0.45)] ring-1 ring-white/14'
                  : 'bg-white shadow-[0_1px_6px_rgba(0,0,0,0.18)] ring-1 ring-[#E5DDDF]',
              )}
            >
              {hydrated ? (
                <img
                  src={isDark ? '/media/nnrg-logo-dark-192.webp' : '/media/nnrg-logo-192.webp'}
                  srcSet={
                    isDark
                      ? '/media/nnrg-logo-dark-192.webp 1x, /media/nnrg-logo-dark-384.webp 2x'
                      : '/media/nnrg-logo-192.webp 1x, /media/nnrg-logo-384.webp 2x'
                  }
                  alt="Nalla Narasimha Reddy Group of Institutions logo"
                  width={93}
                  height={72}
                  loading="lazy"
                  className="h-14 w-auto object-contain"
                />
              ) : (
                <span aria-hidden="true" className="block h-14 w-[72px]" />
              )}
              <noscript>
                <img
                  src="/media/nnrg-logo-dark-192.webp"
                  alt="Nalla Narasimha Reddy Group of Institutions logo"
                  width={93}
                  height={72}
                  loading="lazy"
                  className="h-14 w-auto object-contain"
                />
              </noscript>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
              {SITE.addressShort}
            </p>
          </div>

          {SITE.footer.groups.map((grp) => (
            <div key={grp.heading}>
              <h3 className="text-xs font-semibold tracking-[0.12em] text-[#171417] uppercase dark:text-[#F8F3F5]">
                {grp.heading}
              </h3>
              <ul className="mt-3 space-y-2">
                {grp.links.map((lnk) => (
                  <li key={lnk.label}>
                    <Link
                      to={lnk.to}
                      className="inline-flex min-h-[36px] items-center text-sm text-[#625960] hover:text-[#A6192E] dark:text-[#C7B7BE] dark:hover:text-[#FF8C9A]"
                    >
                      {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-[#E5DDDF] pt-6 text-xs text-[#625960] dark:border-white/10 dark:text-[#A997A0]">
          {SITE.footer.copyright}
        </div>
      </div>
    </footer>
  )
}
