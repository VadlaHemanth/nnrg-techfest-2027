import { loadGlassDialog } from '@/components/ui/Dialog'
import { getFxMode } from '@/lib/fx'
import { getMotionEnabled } from '@/state/motion'

let announced = false

/**
 * Pre-warm GlassDialog and its WebGL shader programs near intent when Liquid Glass
 * is ON so the dialog reaches `data-glass-ready` quickly with zero fallback flash.
 * Keep the optional glass modules off the CSS path.
 */
export function preloadEventDetail(): void {
  if (!import.meta.env.SSR) void import('@/pages/EventDetailPage').catch(() => {})
  if (getFxMode() !== 'full' || !getMotionEnabled()) return
  void loadGlassDialog().catch(() => {})
  if (!announced) {
    announced = true
    void import('@/components/liquid-glass/engine')
      .then((m) => m.announceGlass('frame', 'bend', 'pass'))
      .catch(() => {})
  }
}
