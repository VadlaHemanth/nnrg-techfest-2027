import { loadGlassDialog } from '@/components/ui/Dialog'
import { getFxMode } from '@/lib/fx'
import { getMotionEnabled } from '@/state/motion'

type EventDetailModule = typeof import('@/pages/EventDetailPage')

let cachedDetail: EventDetailModule | null = null
let detailPromise: Promise<EventDetailModule> | null = null

export function getLoadedEventDetail(): EventDetailModule | null {
  return cachedDetail
}

export function loadEventDetail(): Promise<EventDetailModule> {
  if (cachedDetail) return Promise.resolve(cachedDetail)
  detailPromise ??= import('@/pages/EventDetailPage').then((mod) => {
    cachedDetail = mod
    return mod
  })
  return detailPromise
}

/**
 * Pre-warm Event Details modal (and GlassDialog when full Liquid Glass is active)
 * ahead of user click so the very first open has zero chunk wait or blank frame.
 */
export function preloadEventDetail(): void {
  void loadEventDetail().catch(() => {})
  if (getFxMode() === 'full' && getMotionEnabled()) {
    void loadGlassDialog().catch(() => {})
  }
}
