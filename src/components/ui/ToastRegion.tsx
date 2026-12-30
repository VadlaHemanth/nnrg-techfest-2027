import { X } from 'lucide-react'
import { dismissToast, useActiveToast } from '@/state/toast'

/**
 * Lightweight accessible status toast with Undo.
 * Chosen instead of GlassToaster so zero transforms ever touch document/body/pin containers.
 */
export function ToastRegion() {
  const toast = useActiveToast()

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-glass-skip=""
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex justify-center px-4 md:bottom-6 md:justify-end md:px-6"
    >
      {toast && (
        <div
          data-glass-skip=""
          className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl border border-[#E5DDDF] bg-[#FAF8F5]/95 px-4 py-3 text-[#171417] shadow-[0_14px_38px_rgba(17,14,18,0.18)] backdrop-blur-md dark:border-white/16 dark:bg-[#190f15]/90 dark:text-[#F8F3F5] dark:shadow-[0_16px_42px_rgba(0,0,0,0.45)]"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{toast.title}</p>
            {toast.description && (
              <p className="truncate text-xs text-[#625960] dark:text-[#C7B7BE]">{toast.description}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.()
                  dismissToast()
                }}
                className="inline-flex h-8 cursor-pointer items-center rounded-full bg-[#F7E9EC] px-3 text-xs font-semibold text-[#A6192E] hover:bg-[#efd8de] dark:bg-[#A6192E]/25 dark:text-[#FF8C9A] dark:hover:bg-[#A6192E]/35"
              >
                {toast.undoLabel ?? 'Undo'}
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={dismissToast}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-[#625960] hover:bg-[#171417]/8 hover:text-[#171417] dark:text-[#C7B7BE] dark:hover:bg-white/12 dark:hover:text-white"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
