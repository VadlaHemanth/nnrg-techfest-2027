import '@fontsource/archivo-black/latin-400.css'
import '@fontsource-variable/inter/wght.css'
import './styles.css'

import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { GlassSurfaceProvider } from '@/components/liquid-glass/glass-surface'
import { App } from './App'
import { CampusGate } from '@/components/layout/CampusGate'
import { getMotionEnabled } from '@/state/motion'
import { getFxMode } from '@/lib/fx'
import { startCurtain } from '@/lib/startup'
import { guardVisualViewport } from '@/lib/viewportGuard'

declare global {
  interface Window {
    __PRERENDERED_PATH__?: string
  }
}

// Resolve the initial mode before any optional animation import.
getMotionEnabled()
getFxMode()
const rootEl = document.getElementById('root')!
const tree = (
  <StrictMode>
    <BrowserRouter>
      <GlassSurfaceProvider surface="hybrid">
        <App />
      </GlassSurfaceProvider>
    </BrowserRouter>
  </StrictMode>
)

if (window.__PRERENDERED_PATH__ === '/' && window.location.pathname === '/') {
  hydrateRoot(rootEl, tree)
} else {
  createRoot(rootEl).render(tree)
}

// The curtain's gate has its own root: the loader is not part of the
// prerendered page. It leaves once the curtain has faded.
const gateEl = document.getElementById('campus-gate-slot')
if (gateEl && document.documentElement.hasAttribute('data-campus-loading')) {
  const gate = createRoot(gateEl)
  gate.render(
    <StrictMode>
      <GlassSurfaceProvider surface="hybrid">
        <CampusGate />
      </GlassSurfaceProvider>
    </StrictMode>,
  )
  window.addEventListener('campus:ready', () => window.setTimeout(() => gate.unmount(), 600), { once: true })
}

startCurtain()
guardVisualViewport()
