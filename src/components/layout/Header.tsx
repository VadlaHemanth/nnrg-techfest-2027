import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Moon, Pause, Play, Sparkles, Sun } from 'lucide-react'
import { SITE } from '@/data/site'
import { Button } from '@/components/ui/Button'
import { MotionSwitch } from '@/components/ui/MotionSwitch'
import { NavMenu, type NavMenuItemSpec } from '@/components/ui/NavMenu'
import { useSaved } from '@/state/saved'
import { setGlassEnabled, useGlassStatus } from '@/state/glass'
import { setMotionEnabled, useMotionEnabled } from '@/state/motion'
import { toggleThemeWithSweep, useTheme } from '@/state/theme'
import { warmThemeSweep } from '@/lib/glassSweep'
import { useHydrated, useMediaQuery } from '@/lib/glassReady'
import { cn } from '@/lib/utils'
import { updateEffect } from './switchFeedback'
import '@/components/ui/glass.css'

function changeMotion(on: boolean) {
  updateEffect('Motion', () => setMotionEnabled(on))
}

function changeGlass(on: boolean) {
  updateEffect('Liquid Glass', () => setGlassEnabled(on))
}

export function Header() {
  const location = useLocation()
  const { ids: savedIds } = useSaved()
  const motionOn = useMotionEnabled()
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const motionLabel = motionOn ? 'Motion On' : 'Motion Off'
  const motionTitle = reduced ? 'Motion Off · System reduced motion' : motionLabel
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

  // Only fetch the reference turn after the actual engine is available.
  useEffect(() => {
    if (glassStatus.mode !== 'webgl') return
    const timer = window.setTimeout(warmThemeSweep, 1200)
    return () => window.clearTimeout(timer)
  }, [glassStatus.mode])

  const glassState = glassStatus.enabled ? 'On' : 'Off'
  const glassLabel = `Liquid Glass ${glassState}`
  const glassTitle = glassStatus.mode === 'opaque'
    ? 'Liquid Glass On · Solid controls for reduced transparency'
    : glassStatus.mode === 'css'
      ? motionOn ? 'Liquid Glass On · Lightweight effects' : 'Liquid Glass On · Still effects'
      : glassLabel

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

  const savedItem = { label: `Saved (${savedIds.length})`, to: '/?view=saved#departments' }
  const moreItems = [
    savedItem,
    { label: 'Questions', to: '/#faq' },
    { label: 'Arrival & Maps', to: '/#arrive' },
  ]
  const mobileItems: NavMenuItemSpec[] = [
    { label: 'Home', to: '/' },
    { label: 'Events', to: '/#departments' },
    { label: 'About', to: '/#about' },
    { label: 'Team', to: '/#team' },
    ...moreItems,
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
          if (!closing || performance.now() - start >= 420) {
            const menuBtn = document.querySelector('header button[aria-label*="navigation menu"]')
            toggleThemeWithSweep(menuBtn)
            return
          }
          requestAnimationFrame(trigger)
        }
        requestAnimationFrame(trigger)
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
        {/* Left: Original light NNRG logo on crisp white badge in both light and dark themes */}
        <Link
          to="/"
          aria-label="NNRG Tech Fest 2027 home"
          className="site-logo inline-flex shrink-0 items-center rounded-md bg-white p-1 shadow-[0_1px_6px_rgba(0,0,0,0.22)] ring-1 ring-[#E5DDDF] dark:ring-white/20"
        >
          <img
            src="/media/nnrg-logo-192.webp"
            srcSet="/media/nnrg-logo-192.webp 1x, /media/nnrg-logo-384.webp 2x"
            alt="Nalla Narasimha Reddy Group of Institutions logo"
            width={62}
            height={48}
            className="h-8 w-auto object-contain sm:h-9 lg:h-10"
          />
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
                      useDarkControls ? 'bg-ruby-fx' : 'bg-crimson',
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

            <div className={cn('mx-2 inline-flex min-h-10 items-center gap-3', darkOverSky && 'sky-motion')}>
              <MotionSwitch
                checked={motionOn}
                onChange={changeMotion}
                disabled={reduced}
                label={motionLabel}
                aria-label={motionTitle}
                title={motionTitle}
                size="sm"
                dark={useDarkControls}
              />
              <MotionSwitch
                checked={glassStatus.enabled}
                onChange={changeGlass}
                label={glassLabel}
                aria-label={glassTitle}
                title={glassTitle}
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
            <NavMenu items={moreItems} dark={useDarkControls} />
          </div>
        )}

        {/* Mobile compact bar (< 1024px) — 8px gap prevents Liquid Glass COHESION melting */}
        {(!hydrated || !isDesktop) && (
          <div className="flex items-center gap-2 lg:hidden">
            <Button
              size="lg"
              tone={useDarkControls ? 'dark' : 'default'}
              plain
              title={motionTitle}
              aria-label={motionTitle}
              aria-pressed={motionOn}
              disabled={reduced}
              onClick={() => changeMotion(!motionOn)}
              className="glass-toggle motion-toggle w-11 !px-0"
            >
              {motionOn ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
              <span aria-hidden="true">{motionOn ? 'On' : 'Off'}</span>
            </Button>

            <Button
              size="lg"
              tone={useDarkControls ? 'dark' : 'default'}
              plain
              title={glassTitle}
              aria-label={glassTitle}
              aria-pressed={glassStatus.enabled}
              onClick={() => changeGlass(!glassStatus.enabled)}
              className="glass-toggle w-11 !px-0"
            >
              <Sparkles aria-hidden="true" className="size-4" />
              <span aria-hidden="true">{glassState}</span>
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
