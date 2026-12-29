import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowUpRight, Bookmark, Sparkles } from 'lucide-react'
import { SITE } from '@/data/site'
import { Button } from '@/components/ui/Button'
import { MotionSwitch } from '@/components/ui/MotionSwitch'
import { NavMenu, type NavMenuItemSpec } from '@/components/ui/NavMenu'
import { useSaved } from '@/state/saved'
import { setMotionEnabled, useMotionEnabled } from '@/state/motion'
import { getSceneProgress, subscribeSceneProgress } from '@/scene/sceneStore'
import { cn } from '@/lib/utils'

function StaticWaveIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="16"
      height="14"
      viewBox="0 0 16 14"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 transition-opacity', active ? 'opacity-95' : 'opacity-45')}
    >
      <path
        d="M1 7h2l1.5-4 2 8 2.2-6 1.8 4L12 7h3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Header() {
  const location = useLocation()
  const navigate = useNavigate()
  const { ids: savedIds } = useSaved()
  const motionOn = useMotionEnabled()
  const isHome = location.pathname === '/'
  const [homeScrolled, setHomeScrolled] = useState(false)
  const solid = !isHome || homeScrolled

  useEffect(() => {
    if (!isHome) return
    const update = () => {
      if (getSceneProgress() >= 0.935) {
        setHomeScrolled(true)
        return
      }
      const hero = document.getElementById('home')
      if (!hero) {
        setHomeScrolled(window.scrollY > 40)
        return
      }
      const dept = document.getElementById('departments')
      if (!dept) {
        setHomeScrolled(window.scrollY > 60)
        return
      }
      const deptTop = dept.getBoundingClientRect().top
      setHomeScrolled(deptTop <= 76)
    }
    update()
    const unsubProgress = subscribeSceneProgress(() => update())
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    return () => {
      unsubProgress()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [isHome])

  const handleToggleMotion = (next: boolean) => {
    // Remember nearest visible section so toggling Motion keeps context
    let nearestId: string | null = null
    if (isHome) {
      const sections = ['home', 'departments', 'how', 'about', 'team', 'faq', 'arrive']
      let bestDist = Infinity
      for (const sid of sections) {
        const el = document.getElementById(sid)
        if (!el) continue
        const dist = Math.abs(el.getBoundingClientRect().top)
        if (dist < bestDist) {
          bestDist = dist
          nearestId = sid
        }
      }
    }
    setMotionEnabled(next)
    if (isHome && nearestId && nearestId !== 'home') {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.getElementById(nearestId!)?.scrollIntoView({ behavior: 'auto' })
        })
      })
    }
  }

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (to.startsWith('/#')) {
      const id = to.slice(2)
      if (isHome) {
        e.preventDefault()
        document.getElementById(id)?.scrollIntoView({ behavior: motionOn ? 'smooth' : 'auto' })
      } else {
        e.preventDefault()
        navigate(to)
      }
    }
  }

  const activeNavId = (() => {
    if (location.pathname.startsWith('/events')) return 'events'
    if (location.pathname.startsWith('/departments')) return 'departments'
    if (location.pathname.startsWith('/saved')) return 'saved'
    if (location.pathname.startsWith('/register')) return 'register'
    const h = location.hash.replace('#', '')
    if (h === 'departments' || h === 'about' || h === 'team') return h
    return 'home'
  })()

  const darkOverSky = isHome && !solid

  const mobileItems: NavMenuItemSpec[] = [
    { label: 'Home', to: '/' },
    { label: 'Departments', to: '/#departments' },
    { label: 'All Events', to: '/events' },
    { label: 'About', to: '/#about' },
    { label: 'Team', to: '/#team' },
    { label: 'Questions', to: '/#faq' },
    { label: 'Arrival & Maps', to: '/#arrive' },
    {
      label: `Motion: ${motionOn ? 'On' : 'Off'}`,
      to: '#motion',
      separatorBefore: true,
      onAction: () => handleToggleMotion(!motionOn),
    },
  ]

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-colors duration-200',
        darkOverSky ? 'hero-sky-scrim' : 'hero-nav-solid',
      )}
    >
      <div className="safe-top safe-x mx-auto flex h-[64px] max-w-[1440px] items-center justify-between gap-2 pb-2 lg:h-[72px] lg:gap-4">
        {/* Left: Approved original NNRG rectangular logo on white */}
        <Link
          to="/"
          aria-label="NNRG Tech Fest 2027 home"
          className="inline-flex shrink-0 items-center rounded-md bg-white p-1 shadow-[0_1px_4px_rgba(17,14,18,0.14)]"
        >
          <img
            src="/media/nnrg-logo-96.webp"
            srcSet="/media/nnrg-logo-96.webp 1x, /media/nnrg-logo-192.webp 2x"
            alt="Nalla Narasimha Reddy Group of Institutions logo"
            width={62}
            height={48}
            className="h-9 w-auto object-contain lg:h-10"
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
                onClick={(e) => handleNavClick(e, item.to)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative py-2 text-sm font-medium whitespace-nowrap transition-colors',
                  darkOverSky
                    ? active
                      ? 'text-white'
                      : 'text-white/90 hover:text-white'
                    : active
                      ? 'text-[#171417]'
                      : 'text-[#625960] hover:text-[#171417]',
                )}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#A6192E]"
                  />
                )}
              </Link>
            )
          })}
        </nav>

        {/* Right: Desktop controls (8px+ apart between independent glass buttons) */}
        <div className="hidden items-center gap-2 lg:flex">
          <Button
            asChild
            size="md"
            tone={darkOverSky ? 'dark' : 'default'}
            aria-label={`Saved events (${savedIds.length})`}
            icon={<Bookmark className="size-4" />}
          >
            <Link to="/saved">
              <span>Saved</span>
              <span className="ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#A6192E]/12 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-current">
                {savedIds.length}
              </span>
            </Link>
          </Button>

          <div
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full px-3 text-xs font-medium',
              darkOverSky
                ? 'bg-[#110E12]/42 text-white backdrop-blur-sm'
                : 'border border-[#E5DDDF] bg-white/88 text-[#171417]',
            )}
          >
            <StaticWaveIcon active={motionOn} />
            <MotionSwitch
              checked={motionOn}
              onChange={handleToggleMotion}
              label={motionOn ? 'Motion On' : 'Motion Off'}
              size="sm"
              dark={darkOverSky}
            />
          </div>

          <Button
            asChild
            size="md"
            tone="cherry"
            icon={<ArrowUpRight className="size-4" />}
            iconPosition="end"
          >
            <Link to="/register">Register</Link>
          </Button>
        </div>

        {/* Mobile compact bar (< 1024px) — consistent 48px control row, 8px gaps */}
        <div className="flex items-center gap-2 lg:hidden">
          <Button
            asChild
            size="lg"
            tone={darkOverSky ? 'dark' : 'default'}
            className="h-12 min-w-[48px] !px-3"
            aria-label={`Saved events (${savedIds.length})`}
          >
            <Link to="/saved" className="inline-flex items-center gap-1">
              <Bookmark aria-hidden="true" className="size-4" />
              <span className="text-xs font-semibold tabular-nums">{savedIds.length}</span>
            </Link>
          </Button>

          <button
            type="button"
            aria-label={motionOn ? 'Motion On — tap to turn off' : 'Motion Off — tap to turn on'}
            aria-pressed={motionOn}
            onClick={() => handleToggleMotion(!motionOn)}
            className={cn(
              'inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors',
              motionOn
                ? 'border-[#A6192E]/50 bg-[#A6192E]/90 text-white'
                : darkOverSky
                  ? 'border-white/25 bg-[#110E12]/50 text-white/85'
                  : 'border-[#E5DDDF] bg-white/90 text-[#625960]',
            )}
          >
            <Sparkles aria-hidden="true" className="size-4" />
          </button>

          <Button
            asChild
            size="lg"
            tone="cherry"
            className="h-12 !px-3.5 text-xs font-semibold"
          >
            <Link to="/register">
              Register
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
          </Button>

          <NavMenu items={mobileItems} dark={darkOverSky} />
        </div>
      </div>
    </header>
  )
}
