import type { ButtonHTMLAttributes, ReactNode } from 'react'
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  type GlassButtonGroupOrientation,
  type GlassButtonGroupSize,
} from '@/components/liquid-glass'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

export interface ButtonGroupProps {
  children: ReactNode
  'aria-label': string
  size?: GlassButtonGroupSize
  orientation?: GlassButtonGroupOrientation
  className?: string
}

export function ButtonGroup({
  children,
  'aria-label': ariaLabel,
  size = 'lg',
  orientation = 'horizontal',
  className = '',
}: ButtonGroupProps) {
  const fx = useFxMode()

  if (fx === 'full') {
    return (
      <GlassButtonGroup
        aria-label={ariaLabel}
        size={size}
        orientation={orientation}
        className={className}
      >
        {children}
      </GlassButtonGroup>
    )
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center overflow-hidden rounded-full border border-[#E5DDDF] bg-white/85 backdrop-blur-sm',
        orientation === 'vertical' ? 'flex-col' : 'flex-row',
        size === 'lg' ? 'h-12' : size === 'md' ? 'h-10' : 'h-8',
        className,
      )}
    >
      {children}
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
  const fx = useFxMode()

  if (fx === 'full') {
    return (
      <GlassButtonGroupItem asChild={asChild} type={type} className={className} {...rest}>
        {children}
      </GlassButtonGroupItem>
    )
  }

  return (
    <button
      type={type}
      className={cn(
        'inline-flex h-full min-w-[44px] cursor-pointer items-center justify-center gap-1.5 px-3 text-sm font-medium text-[#171417] transition-colors hover:bg-[#F7E9EC] disabled:cursor-not-allowed disabled:opacity-45',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function ButtonGroupSeparator() {
  const fx = useFxMode()
  if (fx === 'full') return <GlassButtonGroupSeparator />
  return <span aria-hidden="true" className="h-5 w-px bg-[#E5DDDF]" />
}
