import {
  createContext,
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

// Keep the real Liquid Glass dialog hidden until its WebGL surface finishes its first draw
// (`data-glass-ready`), then animate smoothly in — zero un-styled flash or fallback swap,
// with a bounded safety reveal so an unsupported or lost GPU never leaves a stuck popup.
const GLASS_READY_BOUND_MS = 2200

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
  onUnavailable,
}: DialogProps & { glass: GlassModule; onUnavailable: () => void }) {
  const [surfaceReady, setSurfaceReady] = useState(false)
  const onUnavailableRef = useRef(onUnavailable)
  useEffect(() => {
    onUnavailableRef.current = onUnavailable
  }, [onUnavailable])

  useEffect(() => {
    if (!open) return
    let settled = false
    const cleanup = () => {
      window.clearTimeout(boundTimer)
      observer.disconnect()
      window.removeEventListener('webglcontextlost', fail, true)
    }
    const reveal = () => {
      if (settled) return
      settled = true
      cleanup()
      const pane = document.querySelector<HTMLElement>('[role="dialog"].nnrg-glass-dialog-pane')
      if (pane) {
        pane.removeAttribute('data-glass-awaiting')
        pane.setAttribute('data-glass-revealed', '')
      }
      setSurfaceReady(true)
      requestAnimationFrame(() => {
        const el = pane?.isConnected
          ? pane
          : document.querySelector<HTMLElement>('[role="dialog"].nnrg-glass-dialog-pane')
        if (el && !el.contains(document.activeElement)) {
          el.focus({ preventScroll: true })
        }
      })
    }
    const fail = () => {
      if (settled) return
      settled = true
      cleanup()
      onUnavailableRef.current()
    }
    const check = () => {
      const pane = document.querySelector<HTMLElement>('[role="dialog"].nnrg-glass-dialog-pane')
      if (pane?.hasAttribute('data-glass-ready')) reveal()
    }
    const observer = new MutationObserver(check)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-glass-ready'],
    })
    window.addEventListener('webglcontextlost', fail, true)
    const boundTimer = window.setTimeout(fail, GLASS_READY_BOUND_MS)
    const f = requestAnimationFrame(check)
    return () => {
      settled = true
      cancelAnimationFrame(f)
      cleanup()
      setSurfaceReady(false)
    }
  }, [open])

  const revealed = open && surfaceReady

  return (
    <DialogGlassContext.Provider value={glass}>
      {open && !revealed && (
        <div
          role="status"
          aria-live="polite"
          className="nnrg-dialog-wait-pill pointer-events-none fixed left-1/2 top-1/2 z-[60] -translate-x-1/2 -translate-y-1/2"
        >
          <span className="nnrg-dialog-wait-dot" aria-hidden="true" />
          <span>Opening details…</span>
        </div>
      )}
      <glass.GlassDialog open={open} onOpenChange={onOpenChange} alert={alert}>
        <glass.GlassDialogContent
          className={cn('max-w-lg', className)}
          data-glass-awaiting={open && !revealed ? '' : undefined}
          data-glass-revealed={revealed ? '' : undefined}
        >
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
  // When Liquid Glass is ON, keep a single surface (never mount native then swap mid-open).
  // If pre-warmed, render GlassDialogSurface immediately; if still fetching on a cold click,
  // wait briefly (bounded at 1200ms) before falling back to native so there is no flash or hang.
  const available = useGlassActive()
  const [wantGlass] = useState(available)
  const [glassMod, setGlassMod] = useState<GlassModule | null>(() =>
    wantGlass ? getLoadedGlassDialog() : null,
  )
  const [glassTimedOut, setGlassTimedOut] = useState(false)

  useEffect(() => {
    if (!wantGlass || glassMod || glassTimedOut) return
    let cancelled = false
    const bound = window.setTimeout(() => {
      if (!cancelled) setGlassTimedOut(true)
    }, GLASS_READY_BOUND_MS)
    loadGlassDialog().then(
      (mod) => {
        if (cancelled) return
        window.clearTimeout(bound)
        setGlassMod(mod)
      },
      () => {
        if (cancelled) return
        window.clearTimeout(bound)
        setGlassTimedOut(true)
      },
    )
    return () => {
      cancelled = true
      window.clearTimeout(bound)
    }
  }, [wantGlass, glassMod, glassTimedOut])

  const useNative = !wantGlass || !available || glassTimedOut
  const awaitingModule = wantGlass && available && !glassMod && !glassTimedOut
  const titleId = useId()
  const nativeRef = useRef<HTMLDialogElement>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!useNative) return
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
  }, [useNative, open, returnFocusTo])

  useEffect(() => {
    if (!useNative || alert) return
    const el = nativeRef.current
    if (!el) return
    const onBackdropClick = (e: MouseEvent) => {
      if (e.target === el) onOpenChange(false)
    }
    el.addEventListener('click', onBackdropClick)
    return () => el.removeEventListener('click', onBackdropClick)
  }, [useNative, alert, onOpenChange])

  if (awaitingModule) return null

  if (!useNative && glassMod) {
    return (
      <GlassDialogSurface
        glass={glassMod}
        open={open}
        onOpenChange={onOpenChange}
        alert={alert}
        className={className}
        title={title}
        description={description}
        footer={footer}
        onUnavailable={() => setGlassTimedOut(true)}
      >
        {children}
      </GlassDialogSurface>
    )
  }

  return (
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
