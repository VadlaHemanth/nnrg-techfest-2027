import type { ReactNode } from 'react'
import { GlassCard, type GlassSurface } from '@/components/liquid-glass'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

export interface PreviewCardProps {
  children: ReactNode
  surface?: GlassSurface | 'clear'
  live?: boolean
  tintAmount?: number
  className?: string
}

export function PreviewCard({
  children,
  surface = 'frosted',
  live = false,
  tintAmount,
  className = '',
}: PreviewCardProps) {
  const fx = useFxMode()

  if (fx === 'full') {
    return (
      <GlassCard
        surface={surface}
        live={live}
        tintAmount={tintAmount}
        className={cn('rounded-[22px]', className)}
      >
        {children}
      </GlassCard>
    )
  }

  return (
    <div
      className={cn(
        'rounded-[22px] border border-white/55 bg-[#FAF8F5]/82 shadow-[0_14px_38px_rgba(17,14,18,0.18)] backdrop-blur-md',
        className,
      )}
    >
      {children}
    </div>
  )
}
