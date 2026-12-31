import { lazy, Suspense, useId } from 'react'
import type { GlassSelectOption } from '@/components/liquid-glass/glass-select'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassSelect = lazy(() =>
  import('@/components/liquid-glass/glass-select').then((m) => ({ default: m.GlassSelect })),
)

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectFieldProps {
  label: string
  options: SelectOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  className?: string
}

export function SelectField({
  label,
  options,
  value,
  onValueChange,
  placeholder,
  className = '',
}: SelectFieldProps) {
  const glassActive = useGlassActive()
  const id = useId()

  const fallback = (
    <div className={cn('inline-flex flex-col gap-1', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="glass-control h-12 w-full min-w-[200px] rounded-full border border-[#E5DDDF] bg-white px-4 pr-10 text-sm font-medium text-[#171417] shadow-xs"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )

  if (!glassActive) {
    return fallback
  }

  const glassOpts: GlassSelectOption[] = options.map((o) => ({
    value: o.value,
    label: o.label,
    disabled: o.disabled,
  }))

  return (
    <div className={cn('inline-flex flex-col gap-1', className)}>
      <Suspense fallback={fallback}>
        <LazyGlassSelect
          label={<span className="sr-only">{label}</span>}
          options={glassOpts}
          value={value}
          onValueChange={(next) => {
            if (next !== null) onValueChange(next)
          }}
          placeholder={placeholder}
          className="w-full min-w-[200px]"
        />
      </Suspense>
    </div>
  )
}
