import { Route, Routes } from 'react-router'
import { GlassSurfaceProvider } from '@/components/liquid-glass'
import { Header } from '@/components/layout/Header'
import { ToastRegion } from '@/components/ui/ToastRegion'
import { HomePage } from '@/pages/HomePage'
import { OpticsLab } from '@/pages/OpticsLab'

export function App() {
  return (
    <GlassSurfaceProvider surface="hybrid">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/__lab" element={<OpticsLab />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
      <ToastRegion />
    </GlassSurfaceProvider>
  )
}
