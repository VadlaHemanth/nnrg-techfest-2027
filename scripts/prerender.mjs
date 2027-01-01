import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const DIST_DIR = path.resolve(process.env.NNRG_DIST || 'dist')
const SSR_ENTRY = path.resolve('dist-ssr/entry-server.js')

const templateRaw = await fs.readFile(path.join(DIST_DIR, 'index.html'), 'utf8')
// Remove default static <title> and <meta name="description"> placeholders so per-route head takes precedence
const template = templateRaw
  .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
  .replace(/<meta\s+name="description"[\s\S]*?\/>\s*/i, '')

const { render } = await import(pathToFileURL(SSR_ENTRY).href)

// Read department & event IDs cleanly via Vite SSR module load or parse built files
const { createServer } = await import('vite')
const server = await createServer({
  logLevel: 'error',
  server: { middlewareMode: true },
  appType: 'custom',
})
let routes = ['/', '/events', '/saved']
try {
  const { DEPARTMENTS } = await server.ssrLoadModule('/src/data/departments.ts')
  const { EVENTS } = await server.ssrLoadModule('/src/data/events.ts')
  routes = [
    ...routes,
    ...DEPARTMENTS.map((d) => `/departments/${d.id}`),
    ...EVENTS.map((e) => `/events/${e.id}`),
    '/404',
  ]
} finally {
  await server.close()
}

let renderedCount = 0
for (const route of routes) {
  const { html: rawHtml, head: rawHead } = render(route)
  // Hoist any React 19 auto-emitted leading <link rel="preload" .../> or <style data-precedence=...> out of #root into <head>
  let html = rawHtml
  const hoisted = []
  while (true) {
    const linkMatch = html.match(/^<link\b[^>]*\/?>/)
    if (linkMatch) {
      hoisted.push(linkMatch[0])
      html = html.slice(linkMatch[0].length)
      continue
    }
    const styleMatch = html.match(/^<style\b[^>]*data-precedence=[^>]*>[\s\S]*?<\/style>/)
    if (styleMatch) {
      hoisted.push(styleMatch[0])
      html = html.slice(styleMatch[0].length)
      continue
    }
    break
  }
  const head = hoisted.length > 0 ? `${rawHead}\n    ${hoisted.join('\n    ')}` : rawHead
  const doc = template.replace('<!--app-head-->', head).replace('<!--app-html-->', html)
  // Cloudflare Pages answers unknown paths with a top-level 404.html and a
  // real 404 status instead of the app shell.
  const outPath =
    route === '/'
      ? path.join(DIST_DIR, 'index.html')
      : route === '/404'
        ? path.join(DIST_DIR, '404.html')
        : path.join(DIST_DIR, route.slice(1), 'index.html')
  await fs.mkdir(path.dirname(outPath), { recursive: true })
  await fs.writeFile(outPath, doc)
  renderedCount++
}

console.log(`PRERENDER_OK routes=${renderedCount - 1} notFound=1`)
