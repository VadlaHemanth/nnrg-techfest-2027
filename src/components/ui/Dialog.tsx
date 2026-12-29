import { useEffect, useRef, type ReactNode } from 'react'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  alert?: boolean
  className?: string
  /** Optional ref to focus back on close when using native fallback */
  returnFocusTo?: HTMLElement | null
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  alert = false,
  className = '',
  returnFocusTo,
}: DialogProps) {
  const fx = useFxMode()
  const nativeRef = useRef<HTMLDialogElement>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (fx === 'full') return
    const el = nativeRef.current
    if (!el) return
    if (open) {
      prevFocusRef.current = (document.activeElement as HTMLElement | null) ?? null
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
      ;(returnFocusTo ?? prevFocusRef.current)?.focus?.()
    }
  }, [fx, open, returnFocusTo])

  useEffect(() => {
    if (fx === 'full' || alert) return
    const el = nativeRef.current
    if (!el) return
    const onBackdropClick = (e: MouseEvent) => {
      if (e.target === el) onOpenChange(false)
    }
    el.addEventListener('click', onBackdropClick)
    return () => el.removeEventListener('click', onBackdropClick)
  }, [fx, alert, onOpenChange])

  if (fx === 'full') {
    return (
      <GlassDialog open={open} onOpenChange={(next: boolean) => onOpenChange(next)} alert={alert}>
        <GlassDialogContent className={cn('max-w-lg', className)}>
          <GlassDialogTitle>{title}</GlassDialogTitle>
          {description && <GlassDialogDescription>{description}</GlassDialogDescription>}
          {children && (
            <div className="mt-2 max-h-[68svh] min-h-0 overflow-y-auto overscroll-contain pr-1">
              {children}
            </div>
          )}
          {footer && <GlassDialogFooter>{footer}</GlassDialogFooter>}
        </GlassDialogContent>
      </GlassDialog>
    )
  }

  return (
    <dialog
      ref={nativeRef}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault()
        onOpenChange(false)
      }}
      className={cn(
        'm-auto w-[min(94vw,36rem)] rounded-3xl border border-[#E5DDDF] bg-[#FAF8F5] p-6 text-[#171417] shadow-2xl backdrop:bg-[#110E12]/55 backdrop:backdrop-blur-xs',
        className,
      )}
    >
      <h2 className="text-xl font-bold tracking-tight text-[#171417]">{title}</h2>
      {description && <p className="mt-1.5 text-sm text-[#625960]">{description}</p>}
      {children && (
        <div className="mt-4 max-h-[68svh] min-h-0 overflow-y-auto overscroll-contain pr-1">
          {children}
        </div>
      )}
      {footer && <div className="mt-6 flex flex-wrap items-center justify-end gap-2">{footer}</div>}
    </dialog>
  )
}

export function DialogCloseButton({
  children,
  variant = 'default',
  onClick,
  value,
}: {
  children: ReactNode
  variant?: 'default' | 'solid' | 'destructive'
  onClick?: () => void
  value?: string
}) {
  const fx = useFxMode()
  if (fx === 'full') {
    return (
      <GlassDialogClose
        variant={variant === 'default' ? undefined : variant}
        value={value}
        onClick={onClick}
      >
        {children}
      </GlassDialogClose>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'lite-btn lite-btn-md',
        variant === 'solid'
          ? 'lite-btn-tinted'
          : variant === 'destructive'
            ? 'border border-[#A6192E]/30 bg-[#F7E9EC] text-[#A6192E] hover:bg-[#f0d8de]'
            : 'lite-btn-clear',
      )}
    >
      {children}
    </button>
  )
}
