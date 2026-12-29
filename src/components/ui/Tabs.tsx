import { lazy, Suspense, useRef, type ReactNode } from 'react'
import type { GlassSurface } from '@/components/liquid-glass/glass-surface'
import type { GlassTabOption } from '@/components/liquid-glass/glass-tabs'
import { useGlassActive } from '@/lib/glassReady'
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
  surface = 'frosted',
  highlightClassName,
  deferUntilVisible = false,
  className = '',
}: TabsProps<T>) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const glassActive = useGlassActive({ deferUntilVisible, targetRef: wrapRef })

  const fallback = (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/82 p-1 shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-white/10',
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
            role="radio"
            aria-checked={active}
            aria-label={opt['aria-label']}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              'inline-flex h-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors',
              active
                ? highlightClassName ??
                    'bg-[#171417]/10 text-[#171417] ring-1 ring-[#A6192E]/25 dark:bg-black/40 dark:text-white dark:ring-white/25'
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
    <div ref={wrapRef} className="inline-flex max-w-full">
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
