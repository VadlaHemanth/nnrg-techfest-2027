import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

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
  const fx = useFxMode()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const handleSelect = (item: NavMenuItemSpec) => {
    setOpen(false)
    if (item.onAction) {
      item.onAction()
      return
    }
    if (item.to.startsWith('/#')) {
      const id = item.to.slice(2)
      const target = document.getElementById(id)
      if (target && window.location.pathname === '/') {
        target.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    navigate(item.to)
  }

  if (fx === 'full') {
    return (
      <div className={className}>
        <GlassMenu open={open} onOpenChange={setOpen}>
          <GlassMenuTrigger
            aria-label="Open navigation menu"
            className={cn(
              'h-12 w-12 px-0',
              dark ? 'text-white' : 'text-[#171417]',
            )}
          >
            <Menu aria-hidden="true" className="size-5" />
          </GlassMenuTrigger>
          <GlassMenuContent align="end" side="bottom" sideOffset={8}>
            {items.map((item) => (
              <div key={item.label}>
                {item.separatorBefore && <GlassMenuSeparator />}
                <GlassMenuItem onSelect={() => handleSelect(item)}>
                  {item.label}
                </GlassMenuItem>
              </div>
            ))}
          </GlassMenuContent>
        </GlassMenu>
      </div>
    )
  }

  return (
    <div className={cn('relative', className)}>
      <button
        type="button"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex size-11 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors',
          dark
            ? 'border-white/25 bg-[#110E12]/50 text-white'
            : 'border-[#E5DDDF] bg-white/90 text-[#171417]',
        )}
      >
        {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
      </button>
      {open && (
        <nav
          aria-label="Mobile menu"
          className="absolute right-0 top-14 z-50 min-w-[210px] rounded-2xl border border-[#E5DDDF] bg-[#FAF8F5] p-2 shadow-xl"
        >
          {items.map((item) => (
            <div key={item.label}>
              {item.separatorBefore && <div className="my-1.5 h-px bg-[#E5DDDF]" />}
              <a
                href={item.to}
                onClick={(e) => {
                  e.preventDefault()
                  handleSelect(item)
                }}
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium text-[#171417] hover:bg-[#F7E9EC] hover:text-[#450D20]"
              >
                {item.label}
              </a>
            </div>
          ))}
        </nav>
      )}
    </div>
  )
}
