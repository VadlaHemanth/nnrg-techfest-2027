import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { Header } from '@/components/layout/Header'
import { RegisterRedirectOverlay } from '@/components/ui/RegisterRedirectOverlay'
import { ToastRegion } from '@/components/ui/ToastRegion'
import { useScrollMemory } from '@/hooks/useScrollMemory'
import { EventsPage } from '@/pages/EventsPage'
import { HomePage } from '@/pages/HomePage'

import { getLoadedEventDetail, loadEventDetail } from '@/lib/preloadDetails'

const EventDetailPage = lazy(() =>
  loadEventDetail().then((m) => ({ default: m.EventDetailPage })),
)
const LazyEventDetailModal = lazy(() =>
  loadEventDetail().then((m) => ({ default: m.EventDetailModal })),
)

function EventDetailModalSlot() {
  const loaded = getLoadedEventDetail()
  if (loaded) return <loaded.EventDetailModal />
  return (
    <Suspense fallback={null}>
      <LazyEventDetailModal />
    </Suspense>
  )
}
const SavedPage = lazy(() => import('@/pages/SavedPage').then((m) => ({ default: m.SavedPage })))
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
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
  const background = (location.state as { background?: typeof location } | null)?.background

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <Header />
      <Suspense fallback={<RouteFallback />}>
        <Routes location={background || location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:eventId" element={<EventDetailPage />} />
          <Route path="/departments/:deptId" element={<EventsPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/register" element={<RegisterPage />} />
          {OpticsLab && <Route path="/__lab" element={<OpticsLab />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      {background && (
        <Routes>
          <Route path="/events/:eventId" element={<EventDetailModalSlot />} />
        </Routes>
      )}
      <div aria-hidden="true" data-glass-skip="" className="nnrg-page-vignette" />
      <ToastRegion />
      <RegisterRedirectOverlay />
    </>
  )
}
