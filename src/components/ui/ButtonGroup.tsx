import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import type {
  GlassButtonGroupOrientation,
  GlassButtonGroupSize,
} from '@/components/liquid-glass/glass-button-group'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassButtonGroup = lazy(() =>
  import('@/components/liquid-glass/glass-button-group').then((m) => ({
    default: m.GlassButtonGroup,
  })),
)
const LazyGlassButtonGroupItem = lazy(() =>
  import('@/components/liquid-glass/glass-button-group').then((m) => ({
    default: m.GlassButtonGroupItem,
  })),
)
const LazyGlassButtonGroupSeparator = lazy(() =>
  import('@/components/liquid-glass/glass-button-group').then((m) => ({
    default: m.GlassButtonGroupSeparator,
  })),
)

const ButtonGroupGlassContext = createContext(false)

export interface ButtonGroupProps {
  children: ReactNode
  'aria-label': string
  size?: GlassButtonGroupSize
  orientation?: GlassButtonGroupOrientation
  deferUntilVisible?: boolean
  className?: string
}

export function ButtonGroup({
  children,
  'aria-label': ariaLabel,
  size = 'lg',
  orientation = 'horizontal',
  deferUntilVisible = false,
  className = '',
}: ButtonGroupProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const glassActive = useGlassActive({ deferUntilVisible, targetRef: wrapRef })

  const fallback = (
    <ButtonGroupGlassContext.Provider value={false}>
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn(
          'glass-control inline-flex items-center overflow-hidden rounded-full border border-[#E5DDDF] bg-white/85 backdrop-blur-sm dark:border-white/15 dark:bg-white/10',
          orientation === 'vertical' ? 'flex-col' : 'flex-row',
          size === 'lg' ? 'h-12' : size === 'md' ? 'h-10' : 'h-8',
          className,
        )}
      >
        {children}
      </div>
    </ButtonGroupGlassContext.Provider>
  )

  return (
    <div ref={wrapRef} className="inline-flex">
      {!glassActive ? (
        fallback
      ) : (
        <Suspense fallback={fallback}>
          <ButtonGroupGlassContext.Provider value={true}>
            <LazyGlassButtonGroup
              aria-label={ariaLabel}
              size={size}
              orientation={orientation}
              className={className}
            >
              {children}
            </LazyGlassButtonGroup>
          </ButtonGroupGlassContext.Provider>
        </Suspense>
      )}
    </div>
  )
}

export interface ButtonGroupItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  asChild?: boolean
}

export function ButtonGroupItem({
  children,
  asChild,
  className = '',
  type = 'button',
  ...rest
}: ButtonGroupItemProps) {
  const useGlass = useContext(ButtonGroupGlassContext)

  const fallback = (
    <button
      type={type}
      className={cn(
        'inline-flex h-full min-w-[44px] cursor-pointer items-center justify-center gap-1.5 px-3 text-sm font-medium text-[#171417] transition-colors hover:bg-rose-tint disabled:cursor-not-allowed disabled:opacity-45 dark:text-[#F8F3F5] dark:hover:bg-white/12',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )

  if (!useGlass) {
    return fallback
  }

  return (
    <Suspense fallback={fallback}>
      <LazyGlassButtonGroupItem asChild={asChild} type={type} className={className} {...rest}>
        {children}
      </LazyGlassButtonGroupItem>
    </Suspense>
  )
}

export function ButtonGroupSeparator() {
  const useGlass = useContext(ButtonGroupGlassContext)
  const fallback = <span aria-hidden="true" className="h-5 w-px bg-[#E5DDDF] dark:bg-white/15" />

  if (!useGlass) return fallback
  return (
    <Suspense fallback={fallback}>
      <LazyGlassButtonGroupSeparator />
    </Suspense>
  )
}
