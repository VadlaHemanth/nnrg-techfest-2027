import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { ScrollEntrances } from '@/components/layout/ScrollEntrances'
import { Header } from '@/components/layout/Header'
import { ToastRegion } from '@/components/ui/ToastRegion'
import { usePageMetadata } from '@/hooks/usePageMetadata'
import { useScrollMemory } from '@/hooks/useScrollMemory'
import { EventsPage } from '@/pages/EventsPage'
import { HomePage } from '@/pages/HomePage'
import './interactions.css'

const EventDetailPage = lazy(() =>
  import('@/pages/EventDetailPage').then(m => ({ default: m.EventDetailPage })),
)
const EventDetailModal = lazy(() =>
  import('@/pages/EventDetailPage').then(m => ({ default: m.EventDetailModal })),
)
const SavedPage = lazy(() => import('@/pages/SavedPage').then((m) => ({ default: m.SavedPage })))
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)
const OpticsLab = import.meta.env.DEV
  ? lazy(() => import('@/pages/OpticsLab').then((m) => ({ default: m.OpticsLab })))
  : null

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] pt-[76px] text-sm text-[#625960] dark:bg-[#0B070A] dark:text-[#C7B7BE]">
      Loading…
    </div>
  )
}

export function App() {
  const location = useLocation()
  useScrollMemory()
  const path = usePageMetadata(location.pathname)
  const missing = path === '/404' && !(OpticsLab && location.pathname === '/__lab')
  const background = (location.state as { background?: typeof location } | null)?.background

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <Header />
      <Suspense fallback={<RouteFallback />}>
        <Routes location={missing ? '/404' : background || location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:eventId" element={<EventDetailPage />} />
          <Route path="/departments/:deptId" element={<EventsPage />} />
          <Route path="/saved" element={<SavedPage />} />
          {OpticsLab && <Route path="/__lab" element={<OpticsLab />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <ScrollEntrances path={(background ?? location).pathname} />
      </Suspense>
      {background && !missing && (
        <Suspense fallback={
          <div className="nnrg-dialog-wait-pill fixed left-1/2 top-1/2 z-[60] -translate-x-1/2 -translate-y-1/2" role="status">
            Opening details…
          </div>
        }>
          <Routes>
            <Route path="/events/:eventId" element={<EventDetailModal />} />
          </Routes>
        </Suspense>
      )}
      <div aria-hidden="true" data-glass-skip="" className="nnrg-page-vignette" />
      <ToastRegion />
    </>
  )
}
