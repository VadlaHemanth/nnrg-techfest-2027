import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { GlassSurfaceProvider } from '@/components/liquid-glass'
import { Header } from '@/components/layout/Header'
import { ToastRegion } from '@/components/ui/ToastRegion'
import { useScrollMemory } from '@/hooks/useScrollMemory'
import { HomePage } from '@/pages/HomePage'

const EventsPage = lazy(() => import('@/pages/EventsPage').then((m) => ({ default: m.EventsPage })))
const DepartmentDeckPage = lazy(() =>
  import('@/pages/DepartmentDeckPage').then((m) => ({ default: m.DepartmentDeckPage })),
)
const EventDetailPage = lazy(() =>
  import('@/pages/EventDetailPage').then((m) => ({ default: m.EventDetailPage })),
)
const EventDetailModal = lazy(() =>
  import('@/pages/EventDetailPage').then((m) => ({ default: m.EventDetailModal })),
)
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
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] pt-[76px] text-sm text-[#625960]">
      Loading…
    </div>
  )
}

export function App() {
  const location = useLocation()
  useScrollMemory()
  const background = (location.state as { background?: typeof location } | null)?.background

  return (
    <GlassSurfaceProvider surface="hybrid">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <Header />
      <Suspense fallback={<RouteFallback />}>
        <Routes location={background || location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:eventId" element={<EventDetailPage />} />
          <Route path="/departments/:deptId" element={<DepartmentDeckPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/register" element={<RegisterPage />} />
          {OpticsLab && <Route path="/__lab" element={<OpticsLab />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        {background && (
          <Routes>
            <Route path="/events/:eventId" element={<EventDetailModal />} />
          </Routes>
        )}
      </Suspense>
      <ToastRegion />
    </GlassSurfaceProvider>
  )
}
