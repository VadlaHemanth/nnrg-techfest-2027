import { useLayoutEffect, useRef } from 'react'
import { headTags, pagePath } from '@/lib/seo'

export function usePageMetadata(pathname: string) {
  const path = pagePath(pathname)
  const current = useRef(window.__PRERENDERED_PATH__)
  useLayoutEffect(() => {
    if (current.current === path) return
    current.current = path
    const head = document.head
    const next = document.createDocumentFragment()
    for (const { tag, attrs, text } of headTags(path)) {
      const element = document.createElement(tag)
      for (const [key, value] of Object.entries(attrs ?? {})) element.setAttribute(key, value)
      if (text) element.textContent = text
      next.append(element)
    }
    head.querySelectorAll([
      'title', 'meta[name="description"]', 'meta[name="robots"]', 'link[rel="canonical"]',
      'meta[property^="og:"]', 'meta[name^="twitter:"]', 'script[type="application/ld+json"]',
    ].join(',')).forEach(element => element.remove())
    head.append(next)
  }, [path])
  return path
}
