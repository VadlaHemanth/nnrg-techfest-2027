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

export function MotionSwitch({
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
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel ?? label ?? 'Liquid Glass'}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'glass-switch inline-flex min-h-11 items-center gap-2 rounded-full',
        disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer',
        className,
      )}
      title={title}
    >
      <span
        aria-hidden="true"
        className={cn(
          'glass-track inline-flex shrink-0 items-center rounded-full border',
          dims,
          checked
            ? 'border-[var(--crimson)] bg-[var(--crimson)]'
            : dark
              ? 'border-white/30 bg-white/20'
              : 'border-black/20 bg-black/15',
        )}
      >
        <span className={cn('glass-thumb inline-block rounded-full bg-white', knob, shift)} />
      </span>
      {label && (
        <span
          aria-hidden="true"
          className={cn(
            'min-w-[98px] text-left text-xs font-medium whitespace-nowrap select-none',
            dark ? 'text-white' : 'text-[var(--foreground)]',
          )}
        >
          {label}
        </span>
      )}
    </button>
  )
}
