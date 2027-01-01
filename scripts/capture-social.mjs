// Run after npm run build. This is an offline capture of the production app.
// All framing styles and sky accents exist only inside this browser context.
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { preview } from 'vite'
import { allowTestRenderer } from '../e2e/glassProbe.ts'
import { chromiumLaunchOptions } from './browser-launch.mjs'

const framing = `
  header { background:none!important; box-shadow:none!important; border:0!important; backdrop-filter:none!important; }
  header::after, header .safe-top > :not(.site-logo), .hero-reveal, .hero-scroll-cue { display:none!important }
  header .site-logo {
    position:fixed; left:50%; top:76px; translate:-50% 0; padding:8px 11px;
    border-radius:20px; box-shadow:0 0 0 3px #ffffffa6,0 0 0 9px #ffffff36,0 8px 24px #26324526;
  }
  .site-logo img { height:68px }
  /* The entrance sits at 40% in the master. Crop the right wing in this
     capture to centre the portico while keeping the real roof mask aligned. */
  .hero-world { width:125%; left:62.5% }
  .nnrg-title-move canvas { opacity:.4 }
  .hero-type-position { left:40%; font-size:106px; bottom:calc(100% - 100% * var(--sign) / .56 + .09em) }
  .nnrg-title-line { line-height:.88; filter:drop-shadow(0 2px 0 #ffffff7a) drop-shadow(0 6px 8px #5c122421) }
  .campus-actions { padding-bottom:118px }
  .campus-actions a { font-size:32px!important; height:104px!important; gap:22px!important; padding-inline:52px!important; }
  .campus-actions a svg { width:34px; height:34px; }
  html.dark .campus-actions a::after {
    content:""; position:absolute; inset:-16px; border:2px solid #ffffff94; border-radius:90px;
    box-shadow: inset 2px 3px 5px #fff9, inset -2px -5px 4px #ffffff4f, 0 14px 28px #23051b33;
    background:linear-gradient(165deg,#ffffff57,transparent 46%,#ffffff17 67%,#ffffff47);
  }
  .hero-bottom-scrim { top:68%; opacity:.52 }
`

// A single transparent layer keeps small glints clean over the sky.
function addAccents() {
  const colors = ['#ffc04a', '#fff8d1', '#e61f2c', '#ff9758']
  const pieces = [
    [98,225,16,-26], [175,93,13,34], [309,297,11,70], [405,190,14,-38],
    [540,90,10,53], [616,231,9,-20], [731,144,8,38], [1192,166,9,65],
    [1310,69,11,-55], [1405,209,12,28], [1559,104,16,32], [1631,296,14,-35],
    [1712,177,10,30], [1846,255,16,54],
  ]
  const glints = [[265,210,32], [490,246,18], [684,109,24], [1276,214,18], [1512,177,30], [1796,119,22]]
  const canvas = document.createElement('canvas')
  canvas.width = 1920
  canvas.height = 330
  canvas.style.cssText = 'position:fixed;left:0;top:0;z-index:100;pointer-events:none'
  const ctx = canvas.getContext('2d')
  pieces.forEach(([x, y, size, angle], i) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle * Math.PI / 180)
    const foil = ctx.createLinearGradient(0, -size / 2, 0, size / 2)
    foil.addColorStop(0, '#fff9e9')
    foil.addColorStop(.45, colors[i % colors.length])
    foil.addColorStop(1, colors[i % colors.length])
    ctx.fillStyle = foil
    ctx.fillRect(-size / 5, -size / 2, size * .4, size)
    ctx.restore()
  })
  const star = new Path2D('M0 -50 Q4 -4 50 0 Q4 4 0 50 Q-4 4 -50 0 Q-4 -4 0 -50')
  ctx.fillStyle = '#fff9dc'
  for (const [x, y, size] of glints) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size / 100, size / 100)
    ctx.fill(star)
    ctx.restore()
  }
  document.body.append(canvas)
}

const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch(chromiumLaunchOptions([
    '--disable-gpu-compositing', '--disable-gpu-rasterization',
    '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--renderer-process-limit=1',
  ]))
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.setDefaultTimeout(225_000)
  // Use the site's WebGL renderer even on a software GPU. Warm up the sky
  // and title first so shader compilation doesn't compete with startup.
  await allowTestRenderer(page)
  await page.addInitScript(() => localStorage.setItem('nnrg.glass.v1', 'off'))
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?fx=full&qa=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('html:not([data-campus-loading])', { state: 'attached' })
  await page.evaluate(async () => {
    await document.fonts.ready
    await document.querySelector('#home picture img').decode()
    document.querySelector('.hero-reveal').click()
  })
  await page.waitForFunction(() => window.__nnrgTitleY === 0 && document.querySelector('.campus-actions[data-lifted]'))
  await page.addStyleTag({ content: framing })
  await page.evaluate(async () => {
    const logo = document.querySelector('header img')
    logo.removeAttribute('srcset')
    logo.src = '/media/nnrg-logo-384.png'
    await logo.decode()
    localStorage.setItem('nnrg.glass.v1', 'on')
    window.dispatchEvent(new StorageEvent('storage', { key: 'nnrg.glass.v1', newValue: 'on' }))
  })
  await page.waitForSelector('html[data-glass-mode=webgl] .campus-actions a[data-glass-ready]', { state: 'attached' })
  await page.evaluate(addAccents)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await sharp(await page.screenshot())
    .jpeg({ quality: 85, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile('public/media/nnrg-tech-fest-2027-hero.jpg')
} finally {
  await browser?.close()
  await server.close()
}
