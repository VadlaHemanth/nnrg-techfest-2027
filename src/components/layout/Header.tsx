import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Bookmark, Moon, Sparkles, Sun } from 'lucide-react'
import { SITE } from '@/data/site'
import { Button } from '@/components/ui/Button'
import { MotionSwitch } from '@/components/ui/MotionSwitch'
import { NavMenu, type NavMenuItemSpec } from '@/components/ui/NavMenu'
import { useSaved } from '@/state/saved'
import { setGlassEnabled, useGlassStatus } from '@/state/glass'
import { useMotionEnabled } from '@/state/motion'
import { toggleThemeWithSweep, useTheme } from '@/state/theme'
import { warmThemeSweep } from '@/lib/glassSweep'
import { useHydrated, useMediaQuery } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

export function Header() {
  const location = useLocation()
  const { ids: savedIds } = useSaved()
  const motionOn = useMotionEnabled()
  const glassStatus = useGlassStatus()
  const theme = useTheme()
  const isDark = theme === 'dark'
  const hydrated = useHydrated()
  const isDesktop = useMediaQuery('(min-width: 1024px)', true)
  const isHome = location.pathname === '/'
  const [homeScrolled, setHomeScrolled] = useState(false)
  const [activeSection, setActiveSection] = useState('home')
  const solid = !isHome || homeScrolled

  useEffect(() => {
    if (!isHome) return
    const sections = ['team', 'about', 'departments'].map(id => document.getElementById(id))
    let stops: number[] = []
    let lastSection = ''
    let lastSolid: boolean | undefined
    const update = () => {
      const y = window.scrollY + 100
      const current = sections[stops.findIndex(top => top <= y)]?.id ?? 'home'
      const solid = current !== 'home' || (motionOn && stops[2] - y <= innerHeight)
      if (current !== lastSection) setActiveSection(current)
      if (solid !== lastSolid) setHomeScrolled(solid)
      lastSection = current
      lastSolid = solid
    }
    const measure = () => {
      const y = window.scrollY
      stops = sections.map(el => el ? el.getBoundingClientRect().top + y : Infinity)
      update()
    }
    measure()
    const observer = new ResizeObserver(measure)
    document.querySelectorAll('main > section').forEach(el => observer.observe(el))
    window.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', update)
    }
  }, [isHome, motionOn])

  // Idle-warm the reference theme-sweep module once the page settles (no-op in lite/static mode).
  useEffect(() => {
    if (!motionOn) return
    const idleId =
      typeof requestIdleCallback === 'function'
        ? requestIdleCallback(() => warmThemeSweep(), { timeout: 2500 })
        : window.setTimeout(() => warmThemeSweep(), 1200)
    return () => {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idleId as number)
      else window.clearTimeout(idleId as number)
    }
  }, [motionOn])

  const handleToggleGlass = (next: boolean) => {
    if (!glassStatus.supported) return
    setGlassEnabled(next)
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>('header [role=switch], header [aria-label^="Liquid Glass"]')
        ?.focus({ preventScroll: true })
    })
  }

  const glassUnavailableTitle =
    glassStatus.reason === 'reduced-transparency'
      ? 'Liquid Glass is disabled by system reduced-transparency preference'
      : glassStatus.reason === 'reduced-motion'
        ? 'Liquid Glass is disabled by system reduced-motion preference'
        : glassStatus.reason === 'context-lost'
          ? 'Liquid Glass paused after graphics context loss'
          : 'Liquid Glass is unavailable on this browser or device'

  const glassLabel = glassStatus.enabled ? 'Liquid Glass On' : 'Liquid Glass Off'
  const glassAriaDesktop = glassStatus.supported
    ? glassStatus.enabled
      ? 'Liquid Glass On'
      : 'Liquid Glass Off'
    : `Liquid Glass unavailable (${glassStatus.reason})`
  const glassAriaMobile = glassStatus.supported
    ? glassStatus.enabled
      ? 'Liquid Glass On — tap to turn off'
      : 'Liquid Glass Off — tap to turn on'
    : 'Liquid Glass unavailable on this device'

  const activeNavId = (() => {
    if (location.pathname.startsWith('/departments') || location.pathname.startsWith('/events')) {
      return 'departments'
    }
    if (location.pathname.startsWith('/saved')) return 'saved'
    if (location.pathname.startsWith('/register')) return 'register'
    if (isHome) return activeSection
    const h = hydrated ? location.hash.replace('#', '') : ''
    if (h === 'departments' || h === 'events' || h === 'about' || h === 'team') {
      return h === 'events' ? 'departments' : h
    }
    return 'home'
  })()

  const darkOverSky = isHome && !solid
  const useDarkControls = isDark || darkOverSky

  const mobileItems: NavMenuItemSpec[] = [
    { label: 'Home', to: '/' },
    { label: 'Events', to: '/#departments' },
    { label: 'About', to: '/#about' },
    { label: 'Team', to: '/#team' },
    { label: 'Questions', to: '/#faq' },
    { label: 'Arrival & Maps', to: '/#arrive' },
    {
      label: `Theme: ${isDark ? 'Dark Glass' : 'Light Glass'}`,
      to: '#theme',
      separatorBefore: true,
      onAction: () => {
        warmThemeSweep()
        const start = performance.now()
        const trigger = () => {
          const closing =
            document.querySelector('[data-glass-morphing]') ||
            document.querySelector('[role="menu"]')
          if (!closing || performance.now() - start >= 900) {
            const menuBtn = document.querySelector('header button[aria-label*="navigation menu"]')
            toggleThemeWithSweep(menuBtn)
            return
          }
          requestAnimationFrame(trigger)
        }
        requestAnimationFrame(() => requestAnimationFrame(trigger))
      },
    },
  ]

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50',
        darkOverSky ? 'hero-sky-scrim' : 'hero-nav-solid',
      )}
    >
      <div className="safe-top safe-x mx-auto flex h-[64px] max-w-[1440px] items-center justify-between gap-2 pb-2 lg:h-[72px] lg:gap-4">
        {/* Left: Theme-matched original NNRG logo on matched surface (never downloads inactive theme asset) */}
        <Link
          to="/"
          aria-label="NNRG Tech Fest 2027 home"
          className={cn(
            'site-logo inline-flex shrink-0 items-center rounded-md p-1 transition-colors',
            isDark
              ? 'bg-[#0b0b0b] shadow-[0_2px_10px_rgba(0,0,0,0.45)] ring-1 ring-white/14'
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
              width={62}
              height={48}
              className="h-8 w-auto object-contain sm:h-9 lg:h-10"
            />
          ) : (
            <span
              aria-hidden="true"
              className="block h-8 w-[41px] sm:h-9 sm:w-[46px] lg:h-10 lg:w-[52px]"
            />
          )}
          <noscript>
            <img
              src="/media/nnrg-logo-dark-96.webp"
              alt="Nalla Narasimha Reddy Group of Institutions logo"
              width={62}
              height={48}
              className="h-8 w-auto object-contain sm:h-9 lg:h-10"
            />
          </noscript>
        </Link>

        {/* Centre: Quiet desktop links */}
        <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
          {SITE.nav.map((item) => {
            const active = activeNavId === item.id
            return (
              <Link
                key={item.id}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative py-2 text-sm font-medium whitespace-nowrap transition-colors',
                  useDarkControls
                    ? active
                      ? 'text-white'
                      : 'text-white/80 hover:text-white'
                    : active
                      ? 'text-[#171417]'
                      : 'text-[#625960] hover:text-[#171417]',
                )}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full',
                      useDarkControls ? 'bg-[#FF5367]' : 'bg-[#A6192E]',
                    )}
                  />
                )}
              </Link>
            )
          })}
        </nav>

        {/* Right: Desktop controls (8px+ apart between independent glass buttons) */}
        {(!hydrated || isDesktop) && (
          <div className="hidden items-center gap-2 lg:flex">
            <Button
              asChild
              size="md"
              tone={useDarkControls ? 'dark' : 'default'}
              aria-label={`Saved ${savedIds.length} ${savedIds.length === 1 ? 'event' : 'events'}`}
              icon={<Bookmark className="size-4" />}
            >
              <Link to="/#departments?view=saved">
                <span>Saved</span>
                <span className="ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#A6192E]/20 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-current">
                  {savedIds.length}
                </span>
              </Link>
            </Button>

            <Button
              size="md"
              tone={useDarkControls ? 'dark' : 'default'}
              aria-label={isDark ? 'Switch to light glass theme' : 'Switch to dark glass theme'}
              onPointerEnter={warmThemeSweep}
              onFocus={warmThemeSweep}
              onClick={(e) => toggleThemeWithSweep(e.currentTarget)}
              className="w-10 !px-0"
            >
              {isDark ? (
                <Sun aria-hidden="true" className="size-4" />
              ) : (
                <Moon aria-hidden="true" className="size-4" />
              )}
            </Button>

            <div className={cn('mx-2 inline-flex min-h-10 items-center', darkOverSky && 'sky-motion')}>
              <MotionSwitch
                checked={glassStatus.enabled}
                disabled={!glassStatus.supported}
                onChange={handleToggleGlass}
                label={glassLabel}
                aria-label={glassAriaDesktop}
                title={glassStatus.supported ? 'Toggle real Liquid Glass effects' : glassUnavailableTitle}
                size="sm"
                dark={useDarkControls}
              />
            </div>

            <Button
              asChild
              size="md"
              tone="cherry"
            >
              <Link to="/#departments">Register</Link>
            </Button>
          </div>
        )}

        {/* Mobile compact bar (< 1024px) — 8px gap prevents Liquid Glass COHESION melting */}
        {(!hydrated || !isDesktop) && (
          <div className="flex items-center gap-2 lg:hidden">
            <Button
              asChild
              size="lg"
              tone={useDarkControls ? 'dark' : 'default'}
              className="min-w-[44px] !px-2"
              aria-label={`${savedIds.length} saved ${savedIds.length === 1 ? 'event' : 'events'}`}
            >
              <Link to="/#departments?view=saved" className="inline-flex items-center !gap-1">
                <Bookmark aria-hidden="true" className="size-4" />
                <span className="text-xs font-semibold tabular-nums">{savedIds.length}</span>
              </Link>
            </Button>

            <Button
              size="lg"
              tone={useDarkControls ? 'dark' : 'default'}
              disabled={!glassStatus.supported}
              title={glassStatus.supported ? 'Toggle real Liquid Glass effects' : glassUnavailableTitle}
              aria-label={glassAriaMobile}
              aria-pressed={glassStatus.enabled}
              onClick={() => handleToggleGlass(!glassStatus.enabled)}
              className={cn('w-11 !px-0', !glassStatus.supported && 'opacity-50')}
            >
              <Sparkles aria-hidden="true" className={cn('size-4', glassStatus.enabled && 'text-[#FF8C9A]')} />
            </Button>

            <Button asChild size="lg" tone="cherry" className="!px-2.5 !text-sm font-semibold">
              <Link to="/#departments">
                Register
              </Link>
            </Button>

            <NavMenu items={mobileItems} dark={useDarkControls} />
          </div>
        )}
      </div>
    </header>
  )
}
