import { Suspense } from 'react'
import { renderToString } from 'react-dom/server'
import { Route, Routes, StaticRouter } from 'react-router'
import { GlassSurfaceProvider } from '@/components/liquid-glass/glass-surface'
import { Header } from '@/components/layout/Header'
import { ToastRegion } from '@/components/ui/ToastRegion'
import { DEPARTMENT_BY_ID, getDepartment } from '@/data/departments'
import { getEventById } from '@/data/events'
import { SITE } from '@/data/site'
import { EventDetailPage } from '@/pages/EventDetailPage'
import { EventsPage } from '@/pages/EventsPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { SavedPage } from '@/pages/SavedPage'

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function metaForUrl(url: string): { title: string; description: string; ogImage: string } {
  const clean = url.split('?')[0].split('#')[0] || '/'
  if (clean === '/') {
    return {
      title: SITE.title,
      description: SITE.description,
      ogImage: '/media/og-campus.jpg',
    }
  }
  if (clean === '/events') {
    return {
      title: `All Events — ${SITE.title}`,
      description: 'Browse, search, and filter all 31 events across six departments at NNRG Tech Fest 2027.',
      ogImage: '/media/og-campus.jpg',
    }
  }
  if (clean === '/saved') {
    return {
      title: `Saved Events — ${SITE.title}`,
      description: 'Review your bookmarked NNRG Tech Fest 2027 events and start your guided registration queue.',
      ogImage: '/media/og-campus.jpg',
    }
  }
  if (clean === '/register') {
    return {
      title: `Register — ${SITE.title}`,
      description: 'Pick an event or resume your saved registration queue for NNRG Tech Fest 2027.',
      ogImage: '/media/og-campus.jpg',
    }
  }
  if (clean.startsWith('/departments/')) {
    const dept = getDepartment(clean.replace('/departments/', ''))
    if (dept) {
      return {
        title: `${dept.fullName} Events — ${SITE.title}`,
        description: `${dept.description} Explore the interactive ${dept.name} event deck.`,
        ogImage: '/media/og-campus.jpg',
      }
    }
  }
  if (clean.startsWith('/events/')) {
    const ev = getEventById(clean.replace('/events/', ''))
    if (ev) {
      const dept = DEPARTMENT_BY_ID[ev.dept]
      const bits = [ev.fee, ev.team, ev.date].filter(Boolean).join(' · ')
      return {
        title: `${ev.name} (${dept.name}) — ${SITE.title}`,
        description: bits
          ? `${ev.name} by ${dept.fullName}: ${bits}. Register via the official NNRG form.`
          : `${ev.name} by ${dept.fullName} at NNRG Tech Fest 2027.`,
        ogImage: '/media/og-campus.jpg',
      }
    }
  }
  return {
    title: SITE.title,
    description: SITE.description,
    ogImage: '/media/og-campus.jpg',
  }
}

export function render(url: string): { html: string; head: string; path: string } {
  const cleanPath = url.split('?')[0].split('#')[0] || '/'
  const meta = metaForUrl(cleanPath)

  const html = renderToString(
    <StaticRouter location={url}>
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
            <Route path="/register" element={<RegisterPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <div aria-hidden="true" className="nnrg-page-vignette" />
        <ToastRegion />
      </GlassSurfaceProvider>
    </StaticRouter>,
  )

  const heroPreloads =
    cleanPath === '/'
      ? [
          `<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="(aspect-ratio > 4/5)" imagesrcset="/media/campus-d-1280.avif 1280w, /media/campus-d-1672.avif 1672w" imagesizes="100vw" />`,
          `<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="(max-aspect-ratio: 4/5)" imagesrcset="/media/campus-m-828.avif 828w, /media/campus-m-1242.avif 1242w, /media/campus-m-2160.avif 2160w" imagesizes="100vw" />`,
          `<link rel="preload" as="image" crossorigin="anonymous" fetchpriority="high" media="(aspect-ratio > 4/5)" href="/media/campus-d-sky-mask.png" />`,
          `<link rel="preload" as="image" crossorigin="anonymous" fetchpriority="high" media="(max-aspect-ratio: 4/5)" href="/media/campus-m-sky-mask.png" />`,
        ]
      : []

  const head = [
    ...heroPreloads,
    `<title>${escapeAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:image" content="${escapeAttr(meta.ogImage)}" />`,
    `<script>window.__PRERENDERED_PATH__=${JSON.stringify(cleanPath)};</script>`,
  ].join('\n    ')

  return { html, head, path: cleanPath }
}
