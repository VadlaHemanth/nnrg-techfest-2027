import { lazy, Suspense } from 'react'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassSwitch = lazy(() =>
  import('@/components/liquid-glass/controls/Switch').then((m) => ({ default: m.Switch })),
)

export interface MotionSwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
  dark?: boolean
}

function NativeSwitchFallback({
  checked,
  onChange,
  label,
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
    <span className={cn('inline-flex items-center gap-2', className)}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ?? 'Motion effects'}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150',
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
            'text-xs font-medium whitespace-nowrap select-none',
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
  const glassActive = useGlassActive()

  if (!glassActive) {
    return <NativeSwitchFallback {...props} />
  }

  return (
    <span className={cn('inline-flex items-center', props.className)}>
      <Suspense fallback={<NativeSwitchFallback {...props} />}>
        <LazyGlassSwitch
          checked={props.checked}
          onChange={props.onChange}
          label={props.label ?? 'Motion'}
          size={props.size ?? 'sm'}
          color="#A6192E"
          theme={props.dark ? 'dark' : 'light'}
        />
      </Suspense>
    </span>
  )
}
