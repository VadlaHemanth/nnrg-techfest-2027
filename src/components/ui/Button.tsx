import {
  cloneElement,
  isValidElement,
  lazy,
  Suspense,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react'
import type { GlassButtonSize } from '@/components/liquid-glass/glass-button'
import type { GlassSurface } from '@/components/liquid-glass/glass-surface'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassButton = lazy(() =>
  import('@/components/liquid-glass/glass-button').then((m) => ({ default: m.GlassButton })),
)

export interface ButtonProps {
  children?: ReactNode
  size?: GlassButtonSize
  material?: 'clear' | 'tinted'
  surface?: GlassSurface
  tint?: number
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  asChild?: boolean
  /** Render crisp pill styling without a nested WebGL layer (e.g. inside a GlassDialog pane). */
  plain?: boolean
  tone?: 'default' | 'dark' | 'cherry'
  className?: string
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  id?: string
  title?: string
  'aria-label'?: string
  'aria-pressed'?: boolean
  'aria-expanded'?: boolean
  'aria-controls'?: string
  'aria-haspopup'?: boolean | 'menu' | 'listbox' | 'tree' | 'grid' | 'dialog'
  onClick?: (event: MouseEvent<HTMLElement>) => unknown
  onPointerEnter?: (event: PointerEvent<HTMLElement>) => unknown
  onFocus?: (event: FocusEvent<HTMLElement>) => unknown
}

export function Button({
  children,
  size = 'md',
  material = 'clear',
  surface,
  tint,
  icon,
  iconPosition = 'start',
  asChild = false,
  plain = false,
  tone = 'default',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const glassActive = useGlassActive() && !plain
  const resolvedMaterial = tone === 'cherry' ? 'tinted' : material
  const toneClass = tone === 'cherry' ? 'btn-cherry' : tone === 'dark' ? 'text-white' : undefined

  const liteClasses = cn(
    'lite-btn',
    size === 'sm' && 'lite-btn-sm',
    size === 'md' && 'lite-btn-md',
    size === 'lg' && 'lite-btn-lg',
    size === 'xl' && 'lite-btn-xl',
    tone === 'cherry' || resolvedMaterial === 'tinted'
      ? 'lite-btn-tinted btn-cherry'
      : tone === 'dark'
        ? 'lite-btn-dark'
        : 'lite-btn-clear',
    className,
  )

  const content = (
    <>
      {icon && iconPosition === 'start' && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      )}
      {children}
      {icon && iconPosition === 'end' && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      )}
    </>
  )

  const fallback =
    asChild && isValidElement(children)
      ? cloneElement(children as ReactElement<{ className?: string; children?: ReactNode }>, {
          ...rest,
          className: cn(
            liteClasses,
            (children as ReactElement<{ className?: string }>).props.className,
          ),
          children: (
            <>
              {icon && iconPosition === 'start' && (
                <span aria-hidden="true" className="inline-flex shrink-0">
                  {icon}
                </span>
              )}
              {(children as ReactElement<{ children?: ReactNode }>).props.children}
              {icon && iconPosition === 'end' && (
                <span aria-hidden="true" className="inline-flex shrink-0">
                  {icon}
                </span>
              )}
            </>
          ),
        })
      : (
          <button type={type} className={liteClasses} {...rest}>
            {content}
          </button>
        )

  if (!glassActive) {
    return fallback
  }

  return (
    <Suspense fallback={fallback}>
      <LazyGlassButton
        size={size}
        material={resolvedMaterial}
        surface={surface}
        tint={tint}
        icon={icon}
        iconPosition={iconPosition}
        asChild={asChild}
        type={asChild ? undefined : type}
        className={cn(toneClass, className)}
        {...rest}
      >
        {children}
      </LazyGlassButton>
    </Suspense>
  )
}
