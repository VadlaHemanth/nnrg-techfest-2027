import { preloadHero } from './scene/heroImages'
import { createElement, Suspense } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { Route, Routes, StaticRouter } from 'react-router'
import { GlassSurfaceProvider } from '@/components/liquid-glass/glass-surface'
import { Header } from '@/components/layout/Header'
import { ToastRegion } from '@/components/ui/ToastRegion'
import { headTags, pagePath } from '@/lib/seo'
import { EventDetailPage } from '@/pages/EventDetailPage'
import { EventsPage } from '@/pages/EventsPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { SavedPage } from '@/pages/SavedPage'
export { indexPaths, origin } from '@/lib/seo'

export function render(url: string): { html: string; head: string; path: string } {
  const cleanPath = pagePath(url)

  const html = renderToString(
    <StaticRouter location={cleanPath}>
      <GlassSurfaceProvider surface="hybrid">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <Header />
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:eventId" element={<EventDetailPage />} />
            <Route path="/departments/:deptId" element={<EventsPage />} />
            <Route path="/saved" element={<SavedPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <div aria-hidden="true" className="nnrg-page-vignette" />
        <ToastRegion />
      </GlassSurfaceProvider>
    </StaticRouter>,
  )

  const head = [
    ...(cleanPath === '/' ? [
      ...preloadHero(),
      '<meta name="google-site-verification" content="tHRVJFcBc7XKeZXWCQn8WnOGORidHBI6lqzmSkul4Qk" />',
    ] : []),
    ...headTags(cleanPath).map(({ tag, attrs, text }) =>
      renderToStaticMarkup(createElement(tag, attrs, text)),
    ),
    `<script>window.__PRERENDERED_PATH__=${JSON.stringify(cleanPath)};</script>`,
  ].join('\n    ')

  return { html, head, path: cleanPath }
}
