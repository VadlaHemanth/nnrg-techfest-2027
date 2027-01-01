import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassMenuBundle = lazy(() =>
  import('@/components/liquid-glass/glass-menu').then((m) => ({
    default: function GlassMenuImpl({
      open,
      onOpenChange,
      items,
      dark,
      onSelect,
    }: {
      open: boolean
      onOpenChange: (open: boolean) => void
      items: NavMenuItemSpec[]
      dark: boolean
      onSelect: (item: NavMenuItemSpec) => void
    }) {
      return (
        <m.GlassMenu tempo="quick" open={open} onOpenChange={onOpenChange}>
          <m.GlassMenuTrigger
            aria-label="Open navigation menu"
            className={cn('w-11 !px-0', dark ? 'text-white' : 'text-[#171417]')}
          >
            <Menu aria-hidden="true" className="size-5" />
          </m.GlassMenuTrigger>
          <m.GlassMenuContent align="end" side="bottom" sideOffset={8}>
            {items.map((item) => (
              <div key={item.label}>
                {item.separatorBefore && <m.GlassMenuSeparator />}
                <m.GlassMenuItem onSelect={() => onSelect(item)}>{item.label}</m.GlassMenuItem>
              </div>
            ))}
          </m.GlassMenuContent>
        </m.GlassMenu>
      )
    },
  })),
)

export interface NavMenuItemSpec {
  label: string
  to: string
  onAction?: () => void
  separatorBefore?: boolean
}

export interface NavMenuProps {
  items: NavMenuItemSpec[]
  dark?: boolean
  className?: string
}

export function NavMenu({ items, dark = false, className = '' }: NavMenuProps) {
  const glassActive = useGlassActive()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [nativeOpen, setNativeOpen] = useState(false)

  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open || !nativeOpen) return
    menu.current?.querySelector<HTMLAnchorElement>('nav a')?.focus({ preventScroll: true })
    function close(e: Event) {
      if (!menu.current?.contains(e.target as Node)) setOpen(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        menu.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    document.addEventListener('focusin', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', escape)
      document.removeEventListener('focusin', close)
    }
  }, [nativeOpen, open])

  const handleSelect = (item: NavMenuItemSpec) => {
    setOpen(false)
    menu.current?.querySelector('button')?.focus({ preventScroll: true })
    if (item.onAction) {
      item.onAction()
      return
    }
    navigate(item.to)
  }

  const fallback = (
    <div ref={menu} className={cn('relative', className)}>
      <button
        type="button"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        onClick={() => {
          setNativeOpen(!open)
          setOpen(!open)
        }}
        className={cn(
          'glass-menu-trigger inline-flex h-12 w-11 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors',
          dark
            ? 'border-white/25 bg-[#110E12]/55 text-white'
            : 'border-[#E5DDDF] bg-white/90 text-[#171417]',
        )}
      >
        {open ? (
          <X aria-hidden="true" className="size-5" />
        ) : (
          <Menu aria-hidden="true" className="size-5" />
        )}
      </button>
      {open && (
        <nav
          aria-label="Navigation menu"
          className="glass-menu-panel absolute right-0 top-14 z-50 max-h-[calc(100dvh-84px)] min-w-[220px] overflow-y-auto rounded-2xl border border-[#E5DDDF] bg-[#FAF8F5]/95 p-2 shadow-xl backdrop-blur-xl dark:border-white/16 dark:bg-[#170e14]/95"
        >
          {items.map((item) => (
            <div key={item.label}>
              {item.separatorBefore && <div className="my-1.5 h-px bg-[#E5DDDF] dark:bg-white/12" />}
              <a
                href={item.to}
                onClick={(e) => {
                  e.preventDefault()
                  handleSelect(item)
                }}
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium text-[#171417] hover:bg-rose-tint hover:text-cherry dark:text-[#F8F3F5] dark:hover:bg-white/10 dark:hover:text-white"
              >
                {item.label}
              </a>
            </div>
          ))}
        </nav>
      )}
    </div>
  )

  if (!glassActive || (nativeOpen && open)) {
    return fallback
  }

  return (
    <div className={className}>
      <Suspense fallback={fallback}>
        <LazyGlassMenuBundle
          open={open}
          onOpenChange={(next) => {
            setNativeOpen(false)
            setOpen(next)
          }}
          items={items}
          dark={dark}
          onSelect={handleSelect}
        />
      </Suspense>
    </div>
  )
}
