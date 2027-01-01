import '@fontsource/archivo-black/latin-400.css'
import '@fontsource-variable/inter/wght.css'
import './styles.css'

import { lazy, StrictMode, Suspense } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { GlassSurfaceProvider } from '@/components/liquid-glass/glass-surface'
import { App } from './App'
import { getMotionEnabled } from '@/state/motion'
import { getFxMode } from '@/lib/fx'
import { startCurtain } from '@/lib/startup'

declare global {
  interface Window {
    __PRERENDERED_PATH__?: string
  }
}

// Resolve the initial mode before any optional animation import.
getMotionEnabled()
getFxMode()
const rootEl = document.getElementById('root')!
const Preview = __DESIGN_PREVIEW__ &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) &&
  (window.frameElement?.id === 'design-site' ||
    (window === window.parent && new URLSearchParams(location.search).get('designs') === '1'))
  ? lazy(() => import('./preview/DesignPreview'))
  : null

const tree = (
  <StrictMode>
    <BrowserRouter>
      <GlassSurfaceProvider surface="hybrid">
        {Preview ? <Suspense><Preview /></Suspense> : <App />}
      </GlassSurfaceProvider>
    </BrowserRouter>
  </StrictMode>
)

if (Preview) {
  // A local comparison opens directly on the chosen section. Only a normal
  // site visit uses the welcome curtain and hydrates the default layout.
  window.dispatchEvent(new Event('campus:ready'))
  document.getElementById('campus-loader')?.remove()
  createRoot(rootEl).render(tree)
} else if (window.__PRERENDERED_PATH__ === '/' && window.location.pathname === '/') {
  hydrateRoot(rootEl, tree)
} else {
  createRoot(rootEl).render(tree)
}

if (!Preview) startCurtain()
