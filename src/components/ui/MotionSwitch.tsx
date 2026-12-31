import { cn } from '@/lib/utils'

export interface MotionSwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  'aria-label'?: string
  title?: string
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
  dark?: boolean
}

function NativeSwitchFallback({
  checked,
  onChange,
  label,
  'aria-label': ariaLabel,
  title,
  disabled = false,
  size = 'sm',
  className,
  dark = false,
}: MotionSwitchProps) {
  const dims =
    size === 'lg' ? 'h-9 w-[72px]' : size === 'md' ? 'h-7 w-[58px]' : 'h-[24px] w-[48px]'
  const knob =
    size === 'lg' ? 'h-7 w-9' : size === 'md' ? 'h-5 w-7' : 'h-[18px] w-[24px]'
  const shift =
    size === 'lg'
      ? checked
        ? 'translate-x-[30px]'
        : 'translate-x-[3px]'
      : size === 'md'
        ? checked
          ? 'translate-x-[25px]'
          : 'translate-x-[3px]'
        : checked
          ? 'translate-x-[20px]'
          : 'translate-x-[3px]'

  return (
    <span className={cn('inline-flex items-center gap-2', disabled && 'opacity-55', className)} title={title}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel ?? label ?? 'Liquid Glass'}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked)
        }}
        className={cn(
          'relative inline-flex shrink-0 items-center rounded-full border transition-colors duration-150',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
          dims,
          checked
            ? 'border-[#A6192E] bg-[#A6192E]'
            : dark
              ? 'border-white/30 bg-white/20'
              : 'border-[#171417]/20 bg-[#171417]/15',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'inline-block rounded-full bg-white shadow-sm transition-transform duration-150',
            knob,
            shift,
          )}
        />
      </button>
      {label && (
        <span
          aria-hidden="true"
          className={cn(
            'min-w-[98px] text-left text-xs font-medium whitespace-nowrap select-none',
            dark ? 'text-white' : 'text-[#171417]',
          )}
        >
          {label}
        </span>
      )}
    </span>
  )
}

export function MotionSwitch(props: MotionSwitchProps) {
  // Always use the crisp lightweight switch so the header never spawns a second
  // independent WebGL2 context alongside engine.ts on cold load or refresh.
  return <NativeSwitchFallback {...props} />
}
