import '@fontsource/archivo-black/latin-400.css'
import '@fontsource-variable/inter/wght.css'
import './styles.css'

import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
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
      <App />
    </BrowserRouter>
  </StrictMode>
)

if (window.__PRERENDERED_PATH__ === '/' && window.location.pathname === '/') {
  hydrateRoot(rootEl, tree)
} else {
  createRoot(rootEl).render(tree)
}
