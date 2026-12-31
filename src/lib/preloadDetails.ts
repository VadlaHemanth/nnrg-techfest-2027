import { loadGlassDialog } from '@/components/ui/Dialog'
import { getFxMode } from '@/lib/fx'
import { getMotionEnabled } from '@/state/motion'

/**
 * Pre-warm GlassDialog when full Liquid Glass is active so first tap on Details
 * opens synchronously with genuine Liquid Glass (0 KB downloaded in lite/static mode).
 */
export function preloadEventDetail(): void {
  if (getFxMode() === 'full' && getMotionEnabled()) {
    void loadGlassDialog().catch(() => {})
  }
}
