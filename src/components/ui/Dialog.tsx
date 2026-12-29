import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const DialogGlassContext = createContext(false)

const LazyGlassDialogBundle = lazy(() =>
  import('@/components/liquid-glass/glass-dialog').then((m) => ({
    default: function GlassDialogImpl({
      open,
      onOpenChange,
      title,
      description,
      children,
      footer,
      alert,
      className,
    }: DialogProps) {
      return (
        <m.GlassDialog
          open={open}
          onOpenChange={(next: boolean) => onOpenChange(next)}
          alert={alert}
        >
          <m.GlassDialogContent className={cn('max-w-lg', className)}>
            <m.GlassDialogTitle>{title}</m.GlassDialogTitle>
            {description && <m.GlassDialogDescription>{description}</m.GlassDialogDescription>}
            {children && (
              <div className="mt-2 max-h-[68svh] min-h-0 overflow-y-auto overscroll-contain pr-1">
                {children}
              </div>
            )}
            {footer && <m.GlassDialogFooter>{footer}</m.GlassDialogFooter>}
          </m.GlassDialogContent>
        </m.GlassDialog>
      )
    },
  })),
)

const LazyGlassDialogClose = lazy(() =>
  import('@/components/liquid-glass/glass-dialog').then((m) => ({ default: m.GlassDialogClose })),
)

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
  const glassActive = useGlassActive()
  const nativeRef = useRef<HTMLDialogElement>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (glassActive) return
    const el = nativeRef.current
    if (!el) return
    if (open) {
      prevFocusRef.current = (document.activeElement as HTMLElement | null) ?? null
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
      ;(returnFocusTo ?? prevFocusRef.current)?.focus?.()
    }
  }, [glassActive, open, returnFocusTo])

  useEffect(() => {
    if (glassActive || alert) return
    const el = nativeRef.current
    if (!el) return
    const onBackdropClick = (e: MouseEvent) => {
      if (e.target === el) onOpenChange(false)
    }
    el.addEventListener('click', onBackdropClick)
    return () => el.removeEventListener('click', onBackdropClick)
  }, [glassActive, alert, onOpenChange])

  const fallback = (
    <DialogGlassContext.Provider value={false}>
      <dialog
        ref={nativeRef}
        aria-modal="true"
        onCancel={(e) => {
          e.preventDefault()
          onOpenChange(false)
        }}
        className={cn(
          'm-auto w-[min(94vw,36rem)] rounded-3xl border border-[#E5DDDF] bg-[#FAF8F5] p-6 text-[#171417] shadow-2xl backdrop:bg-[#110E12]/55 backdrop:backdrop-blur-xs dark:border-white/16 dark:bg-[#180e14]/96 dark:text-[#F8F3F5] dark:backdrop:bg-black/70',
          className,
        )}
      >
        <h2 className="text-xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">{title}</h2>
        {description && (
          <p className="mt-1.5 text-sm text-[#625960] dark:text-[#C7B7BE]">{description}</p>
        )}
        {children && (
          <div className="mt-4 max-h-[68svh] min-h-0 overflow-y-auto overscroll-contain pr-1">
            {children}
          </div>
        )}
        {footer && (
          <div className="mt-6 flex flex-wrap items-center justify-end gap-2">{footer}</div>
        )}
      </dialog>
    </DialogGlassContext.Provider>
  )

  if (!glassActive) {
    return fallback
  }

  return (
    <Suspense fallback={fallback}>
      <DialogGlassContext.Provider value={true}>
        <LazyGlassDialogBundle
          open={open}
          onOpenChange={onOpenChange}
          title={title}
          description={description}
          footer={footer}
          alert={alert}
          className={className}
        >
          {children}
        </LazyGlassDialogBundle>
      </DialogGlassContext.Provider>
    </Suspense>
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
  const useGlass = useContext(DialogGlassContext)

  const fallback = (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'lite-btn lite-btn-md',
        variant === 'solid'
          ? 'lite-btn-tinted'
          : variant === 'destructive'
            ? 'border border-[#A6192E]/30 bg-[#F7E9EC] text-[#A6192E] hover:bg-[#f0d8de] dark:border-[#FF5367]/35 dark:bg-[#A6192E]/25 dark:text-[#FF8C9A] dark:hover:bg-[#A6192E]/35'
            : 'lite-btn-clear',
      )}
    >
      {children}
    </button>
  )

  if (!useGlass) {
    return fallback
  }

  return (
    <Suspense fallback={fallback}>
      <LazyGlassDialogClose
        variant={variant === 'default' ? undefined : variant}
        value={value}
        onClick={onClick}
      >
        {children}
      </LazyGlassDialogClose>
    </Suspense>
  )
}
