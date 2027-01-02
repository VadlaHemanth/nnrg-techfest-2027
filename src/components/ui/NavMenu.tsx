import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { glassModule, useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'
import { MotionSwitch, type MotionSwitchProps } from './MotionSwitch'

const useGlassMenuBundle = glassModule(() =>
  import('@/components/liquid-glass/glass-menu').then((m) => ({
    default: function GlassMenuImpl({
      open,
      onOpenChange,
      items,
      dark,
      motion,
      onSelect,
    }: {
      open: boolean
      onOpenChange: (open: boolean) => void
      items: NavMenuItemSpec[]
      dark: boolean
      motion?: MotionSwitchProps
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
          <m.GlassMenuContent className="header-menu" align="end" side="bottom" sideOffset={8}>
            {items.map((item) => (
              <m.GlassMenuItem key={item.to} onSelect={() => onSelect(item)}>{item.label}</m.GlassMenuItem>
            ))}
            {motion && (
              <>
                <m.GlassMenuSeparator />
                <m.GlassMenuCheckboxItem
                  value="motion"
                  checked={motion.checked}
                  disabled={motion.disabled}
                  aria-label={motion['aria-label']}
                  onCheckedChange={motion.onChange}
                  closeOnSelect
                  className="motion-menu-item"
                >
                  {motion.label}
                </m.GlassMenuCheckboxItem>
              </>
            )}
          </m.GlassMenuContent>
        </m.GlassMenu>
      )
    },
  })),
)

export interface NavMenuItemSpec {
  label: string
  to: string
}

export interface NavMenuProps {
  items: NavMenuItemSpec[]
  dark?: boolean
  motion?: MotionSwitchProps
  className?: string
}

export function NavMenu({ items, motion, dark = false, className = '' }: NavMenuProps) {
  const glassActive = useGlassActive()
  const GlassMenuBundle = useGlassMenuBundle(glassActive)?.default
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [nativeOpen, setNativeOpen] = useState(false)

  const menu = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef(false)
  // Runs only from the switch's change event, after render.
  function changeMotion(checked: boolean) {
    restoreFocus.current = true
    setOpen(false)
    motion?.onChange(checked)
  }
  // Changing Motion can replace the Glass trigger with its native equivalent.
  useLayoutEffect(() => {
    if (!restoreFocus.current) return
    restoreFocus.current = false
    menu.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [motion?.checked])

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
          className="glass-menu-panel absolute right-0 top-14 z-50 min-w-[220px] overflow-y-auto rounded-2xl border border-[#E5DDDF] bg-[#FAF8F5]/95 p-2 shadow-xl backdrop-blur-xl dark:border-white/16 dark:bg-[#170e14]/95"
        >
          {items.map((item) => (
            <a
              key={item.to}
              href={item.to}
              onClick={(e) => {
                e.preventDefault()
                handleSelect(item)
              }}
              className="relative flex min-h-[44px] items-center px-3.5 text-sm font-medium text-[#171417] hover:text-cherry dark:text-[#F8F3F5] dark:hover:text-white"
            >
              {item.label}
            </a>
          ))}
          {motion && (
            <div className="mt-1.5 border-t border-[#E5DDDF] px-3.5 pt-1.5 dark:border-white/12">
              <MotionSwitch {...motion} onChange={changeMotion} />
            </div>
          )}
        </nav>
      )}
    </div>
  )

  if (!GlassMenuBundle || (nativeOpen && open)) {
    return fallback
  }

  return (
    <div ref={menu} className={className}>
      <GlassMenuBundle
        open={open}
        onOpenChange={(next) => {
          setNativeOpen(false)
          setOpen(next)
        }}
        items={items}
        motion={motion && { ...motion, onChange: changeMotion }}
        dark={dark}
        onSelect={handleSelect}
      />
    </div>
  )
}
