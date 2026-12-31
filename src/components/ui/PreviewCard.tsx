import { lazy, Suspense, useRef, type ReactNode } from 'react'
import type { GlassSurface } from '@/components/liquid-glass/glass-surface'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const LazyGlassCard = lazy(() =>
  import('@/components/liquid-glass/glass-card').then((m) => ({ default: m.GlassCard })),
)

export interface PreviewCardProps {
  children: ReactNode
  surface?: GlassSurface | 'clear'
  material?: 'clear' | 'tinted'
  tintColor?: string
  live?: boolean
  adaptive?: boolean
  tintAmount?: 'clear' | 'default' | 'tinted' | number
  deferUntilVisible?: boolean
  className?: string
}

export function PreviewCard({
  children,
  surface = 'frosted',
  material = 'clear',
  tintColor,
  live = false,
  adaptive = false,
  tintAmount,
  deferUntilVisible = false,
  className = '',
}: PreviewCardProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const glassActive = useGlassActive({ deferUntilVisible, targetRef: wrapRef })

  const fallback = (
    <div
      className={cn(
        'glass-control rounded-[22px] border border-white/55 bg-[#FAF8F5]/82 text-[#171417] shadow-[0_14px_38px_rgba(17,14,18,0.18)] backdrop-blur-md dark:border-white/15 dark:bg-[#1a1016]/75 dark:text-[#F8F3F5]',
        className,
      )}
    >
      {children}
    </div>
  )

  return (
    <div ref={wrapRef} className="w-full">
      {!glassActive ? (
        fallback
      ) : (
        <Suspense fallback={fallback}>
          <LazyGlassCard
            surface={surface}
            material={material}
            tintColor={tintColor}
            live={live}
            adaptive={adaptive}
            tintAmount={tintAmount}
            className={cn('rounded-[22px]', className)}
          >
            {children}
          </LazyGlassCard>
        </Suspense>
      )}
    </div>
  )
}
