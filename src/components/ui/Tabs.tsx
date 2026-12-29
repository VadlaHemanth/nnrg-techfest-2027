import type { ReactNode } from 'react'
import { GlassTabs, type GlassTabOption } from '@/components/liquid-glass'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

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
  className?: string
}

export function Tabs<T extends string>({
  options,
  value,
  onValueChange,
  'aria-label': ariaLabel,
  size = 'lg',
  className = '',
}: TabsProps<T>) {
  const fx = useFxMode()

  if (fx === 'full') {
    const glassOpts: GlassTabOption<T>[] = options.map((o) => ({
      value: o.value,
      label: o.label,
      icon: o.icon,
      'aria-label': o['aria-label'],
    }))
    return (
      <GlassTabs
        aria-label={ariaLabel}
        options={glassOpts}
        value={value}
        onValueChange={onValueChange}
        size={size}
        className={className}
      />
    )
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-[#E5DDDF] bg-[#F2ECEE] p-1',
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
            role="tab"
            aria-selected={active}
            aria-label={opt['aria-label']}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              'inline-flex h-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
              active
                ? 'bg-white text-[#171417] shadow-xs ring-1 ring-[#A6192E]/25'
                : 'text-[#625960] hover:text-[#171417]',
            )}
          >
            {opt.icon}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
