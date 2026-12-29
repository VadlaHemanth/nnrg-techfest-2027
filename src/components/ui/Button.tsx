import {
  cloneElement,
  isValidElement,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react'
import { GlassButton, type GlassButtonSize, type GlassSurface } from '@/components/liquid-glass'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

export interface ButtonProps {
  children?: ReactNode
  size?: GlassButtonSize
  material?: 'clear' | 'tinted'
  surface?: GlassSurface
  tint?: number
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  asChild?: boolean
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
  tone = 'default',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const fx = useFxMode()
  const resolvedMaterial = tone === 'cherry' ? 'tinted' : material
  const toneClass = tone === 'cherry' ? 'btn-cherry' : tone === 'dark' ? 'text-white' : undefined

  if (fx === 'full') {
    return (
      <GlassButton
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
      </GlassButton>
    )
  }

  const liteClasses = cn(
    'lite-btn',
    size === 'sm' && 'lite-btn-sm',
    size === 'md' && 'lite-btn-md',
    size === 'lg' && 'lite-btn-lg',
    size === 'xl' && 'lite-btn-xl',
    tone === 'cherry' || resolvedMaterial === 'tinted'
      ? 'lite-btn-tinted'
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

  if (asChild && isValidElement(children)) {
    const child = children as ReactElement<{ className?: string; children?: ReactNode }>
    return cloneElement(child, {
      className: cn(liteClasses, child.props.className),
      children: (
        <>
          {icon && iconPosition === 'start' && (
            <span aria-hidden="true" className="inline-flex shrink-0">
              {icon}
            </span>
          )}
          {child.props.children}
          {icon && iconPosition === 'end' && (
            <span aria-hidden="true" className="inline-flex shrink-0">
              {icon}
            </span>
          )}
        </>
      ),
    })
  }

  return (
    <button type={type} className={liteClasses} {...rest}>
      {content}
    </button>
  )
}
