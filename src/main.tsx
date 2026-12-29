import '@fontsource/archivo-black/latin-400.css'
import '@fontsource-variable/inter/wght.css'
import './styles.css'

import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { GlassSurfaceProvider } from '@/components/liquid-glass/glass-surface'
import { App } from './App'

declare global {
  interface Window {
    __PRERENDERED_PATH__?: string
  }
}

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
