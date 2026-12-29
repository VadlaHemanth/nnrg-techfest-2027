import { useId } from 'react'
import { GlassSelect, type GlassSelectOption } from '@/components/liquid-glass/glass-select'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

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
  const fx = useFxMode()
  const id = useId()

  if (fx === 'full') {
    const glassOpts: GlassSelectOption[] = options.map((o) => ({
      value: o.value,
      label: o.label,
      disabled: o.disabled,
    }))
    return (
      <div className={cn('inline-flex flex-col gap-1', className)}>
        <GlassSelect
          label={<span className="sr-only">{label}</span>}
          options={glassOpts}
          value={value}
          onValueChange={(next) => {
            if (next !== null) onValueChange(next)
          }}
          placeholder={placeholder}
          className="w-full min-w-[200px]"
        />
      </div>
    )
  }

  return (
    <div className={cn('inline-flex flex-col gap-1', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="h-12 w-full min-w-[200px] rounded-full border border-[#E5DDDF] bg-white px-4 pr-10 text-sm font-medium text-[#171417] shadow-xs"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}
