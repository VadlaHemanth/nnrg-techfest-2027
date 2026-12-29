import { lazy, Suspense, useLayoutEffect, useRef, type ReactNode } from 'react'
import type { GlassSurface } from '@/components/liquid-glass/glass-surface'
import type { GlassTabOption } from '@/components/liquid-glass/glass-tabs'
import { useGlassActive, useHydrated } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassTabs = lazy(() =>
  import('@/components/liquid-glass/glass-tabs').then((m) => ({ default: m.GlassTabs })),
)

export interface TabOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
  'aria-label'?: string
}

export interface TabsProps<T extends string> {
  options: TabOption<T>[]
  value: T
  onValueChange: (value: T) => void
  'aria-label': string
  size?: 'sm' | 'md' | 'lg'
  surface?: GlassSurface
  highlightClassName?: string
  deferUntilVisible?: boolean
  className?: string
}

export function Tabs<T extends string>({
  options,
  value,
  onValueChange,
  'aria-label': ariaLabel,
  size = 'lg',
  surface = 'liquid',
  highlightClassName = 'bg-white shadow-sm dark:bg-[#683040]',
  deferUntilVisible = false,
  className = '',
}: TabsProps<T>) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const hydrated = useHydrated()
  const glassActive = useGlassActive({ deferUntilVisible, targetRef: wrapRef })

  // Center the selected option within its own scrollport without moving the document.
  useLayoutEffect(() => {
    const root = wrapRef.current
    if (!root) return
    const fade = () => {
      root.toggleAttribute('data-more-left', root.scrollLeft > 2)
      root.toggleAttribute('data-more-right', root.scrollLeft + root.clientWidth < root.scrollWidth - 2)
    }
    root.addEventListener('scroll', fade, { passive: true })
    const align = () => {
      fade()
      const active = root.querySelector<HTMLElement>('[role=radio][aria-checked=true]')
      if (!active) return
      const box = active.getBoundingClientRect()
      const clip = root.getBoundingClientRect()
      if (box.left < clip.left + 30 || box.right > clip.right - 30)
        root.scrollLeft += box.left - clip.left + (box.width - clip.width) / 2
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(root)
    const swaps = new MutationObserver(align)
    swaps.observe(root, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      swaps.disconnect()
      root.removeEventListener('scroll', fade)
    }
  }, [value, glassActive])

  const fallback = (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-black/[.055] p-1 dark:bg-white/[.09]',
        size === 'lg' ? 'h-12' : size === 'md' ? 'h-10' : 'h-9',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            disabled={!hydrated}
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => {
              const at = options.indexOf(opt)
              const position: Record<string, number> = {
                ArrowLeft: at - 1,
                ArrowRight: at + 1,
                Home: 0,
                End: options.length - 1,
              }
              if (!Object.hasOwn(position, e.key)) return
              e.preventDefault()
              const next = (position[e.key] + options.length) % options.length
              onValueChange(options[next].value)
              const radios = wrapRef.current?.querySelectorAll<HTMLElement>('[role=radio]')
              radios?.[next]?.focus({ preventScroll: true })
            }}
            aria-label={opt['aria-label']}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              'inline-flex h-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors',
              active
                ? highlightClassName
                : 'text-[#423A40] hover:text-[#171417] dark:text-[#E5D7DD] dark:hover:text-white',
            )}
          >
            {opt.icon}
            {opt.label}
          </button>
        )
      })}
    </div>
  )

  const glassOpts: GlassTabOption<string>[] = options.map((o) => ({
    value: o.value,
    label: o.label,
    icon: o.icon,
    'aria-label': o['aria-label'],
  }))

  return (
    <div ref={wrapRef} className="tab-rail no-scrollbar">
      {!glassActive ? (
        fallback
      ) : (
        <Suspense fallback={fallback}>
          <LazyGlassTabs
            aria-label={ariaLabel}
            options={glassOpts}
            value={value}
            onValueChange={(next) => onValueChange(next as T)}
            size={size}
            surface={surface}
            highlightClassName={highlightClassName}
            className={className}
          />
        </Suspense>
      )}
    </div>
  )
}
