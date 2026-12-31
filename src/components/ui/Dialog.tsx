import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useId,
  useState,
  useRef,
  type ReactNode,
} from 'react'
import { useGlassActive } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

type GlassModule = typeof import('@/components/liquid-glass/glass-dialog')
const DialogGlassContext = createContext<GlassModule | null>(null)

let cachedGlassDialog: GlassModule | null = null
let glassDialogPromise: Promise<GlassModule> | null = null

export function getLoadedGlassDialog(): GlassModule | null {
  return cachedGlassDialog
}

export function loadGlassDialog(): Promise<GlassModule> {
  if (cachedGlassDialog) return Promise.resolve(cachedGlassDialog)
  glassDialogPromise ??= import('@/components/liquid-glass/glass-dialog').then((glass) => {
    cachedGlassDialog = glass
    return glass
  })
  return glassDialogPromise
}

function GlassDialogSurface({
  glass,
  open,
  onOpenChange,
  alert,
  title,
  description,
  children,
  footer,
  className,
}: DialogProps & { glass: GlassModule }) {
  return (
    <DialogGlassContext.Provider value={glass}>
      <glass.GlassDialog open={open} onOpenChange={onOpenChange} alert={alert}>
        <glass.GlassDialogContent className={cn('max-w-lg', className)}>
          <glass.GlassDialogTitle>{title}</glass.GlassDialogTitle>
          {description && <glass.GlassDialogDescription>{description}</glass.GlassDialogDescription>}
          {children && (
            <div className="mt-2 max-h-[68svh] min-h-0 overflow-y-auto overscroll-contain pr-1">
              {children}
            </div>
          )}
          {footer && <glass.GlassDialogFooter>{footer}</glass.GlassDialogFooter>}
        </glass.GlassDialogContent>
      </glass.GlassDialog>
    </DialogGlassContext.Provider>
  )
}

// Keep the WebGL dialog and its dependencies off the static route.
const EnhancedDialog = lazy(async () => {
  const glass = await loadGlassDialog()
  return {
    default: function Surface(props: DialogProps) {
      return <GlassDialogSurface glass={glass} {...props} />
    },
  }
})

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
  // The page is already code-split. Never replace an open dialog's focus trap
  // with a second one while its controls are upgrading after first paint.
  const available = useGlassActive()
  const [initialGlass] = useState(available)
  const glassActive = available && (initialGlass || alert)
  const titleId = useId()
  const nativeRef = useRef<HTMLDialogElement>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (glassActive) return
    const el = nativeRef.current
    if (!el) return
    const root = document.documentElement
    const lockScroll = () => {
      const gap = window.innerWidth - root.clientWidth
      root.dataset.dialogLock = ''
      root.style.overflow = 'hidden'
      if (gap > 0) root.style.paddingRight = `${gap}px`
    }
    const unlockScroll = () => {
      delete root.dataset.dialogLock
      root.style.removeProperty('overflow')
      root.style.removeProperty('padding-right')
    }
    if (open) {
      prevFocusRef.current = (document.activeElement as HTMLElement | null) ?? null
      lockScroll()
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
      unlockScroll()
      ;(returnFocusTo ?? prevFocusRef.current)?.focus?.({ preventScroll: true })
    }
    return () => {
      if (el.open) el.close()
      unlockScroll()
      const restore = returnFocusTo ?? prevFocusRef.current
      if (restore?.isConnected) {
        requestAnimationFrame(() => {
          if (restore.isConnected && document.activeElement === document.body) {
            restore.focus({ preventScroll: true })
          }
        })
      }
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
    <DialogGlassContext.Provider value={null}>
      <dialog
        ref={nativeRef}
        aria-labelledby={titleId}
        aria-modal="true"
        onCancel={(e) => {
          e.preventDefault()
          onOpenChange(false)
        }}
        className={cn(
          'nnrg-native-dialog m-auto w-[min(94vw,36rem)] rounded-[28px] border border-[#E5DDDF] bg-[#FAF8F5]/95 p-6 text-[#171417] shadow-[0_28px_80px_rgba(25,6,14,0.26),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-2xl backdrop:bg-[#110E12]/52 backdrop:backdrop-blur-sm dark:border-white/18 dark:bg-[#190d14]/94 dark:text-[#F8F3F5] dark:shadow-[0_28px_80px_rgba(0,0,0,0.62),inset_0_1px_1px_rgba(255,255,255,0.16)] dark:backdrop:bg-black/68',
          className,
        )}
      >
        <h2 id={titleId} className="text-xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 text-sm text-[#625960] dark:text-[#C7B7BE]">{description}</p>
        )}
        {children && (
          <div className="mt-4 max-h-[68svh] min-h-0 overflow-y-auto overscroll-contain pr-1">
            {children}
          </div>
        )}
        {footer && <div className="mt-6 flex flex-wrap items-center justify-end gap-2">{footer}</div>}
      </dialog>
    </DialogGlassContext.Provider>
  )

  if (!glassActive) {
    return fallback
  }

  const loadedGlass = getLoadedGlassDialog()
  if (loadedGlass) {
    return (
      <GlassDialogSurface
        glass={loadedGlass}
        open={open}
        onOpenChange={onOpenChange}
        alert={alert}
        className={className}
        title={title}
        description={description}
        footer={footer}
      >
        {children}
      </GlassDialogSurface>
    )
  }

  return (
    <Suspense fallback={fallback}>
      <EnhancedDialog
        open={open}
        onOpenChange={onOpenChange}
        alert={alert}
        className={className}
        title={title}
        description={description}
        footer={footer}
      >
        {children}
      </EnhancedDialog>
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
  const glass = useContext(DialogGlassContext)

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

  if (!glass) {
    return fallback
  }

  return (
    <glass.GlassDialogClose
      variant={variant === 'default' ? undefined : variant}
      value={value}
      onClick={onClick}
    >
      {children}
    </glass.GlassDialogClose>
  )
}
