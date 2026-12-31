import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { chromium } from '@playwright/test'
import { chromiumLaunchOptions } from './browser-launch.mjs'

// Build the icons and link preview from the same untinted artwork and campus
// photograph as the page. The checked-in derivatives also work without masters.
const media = path.resolve('public/media')
const masters = process.env.NNRG_BRAND_SOURCE_DIR
const logo = masters ? path.join(masters, 'logo.png') : path.join(media, 'nnrg-logo-384.png')
const campus = masters
  ? path.join(masters, 'NNRG-Shot-01-Desktop-Master-V3.png')
  : path.join(media, 'campus-d-1672.webp')

const icons = []
for (const size of [16, 32, 64, 192, 180]) {
  // Fit the entire wordmark, crest and subtitle within the white disc.
  // Supersample before downscaling so the 16px icon retains smooth edges.
  const disc = Math.max(256, size * 2)
  const side = Math.round(disc * 0.84)
  const art = await sharp(logo).resize(side).png().toBuffer()
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${disc}" height="${disc}">
    <circle cx="50%" cy="50%" r="50%" fill="white"/>
  </svg>`)
  const full = await sharp({ create: { width: disc, height: disc, channels: 4, background: 'white' } })
    .composite([{ input: art, gravity: 'centre' }, { input: mask, blend: 'dest-in' }])
    .png().toBuffer()
  const png = await sharp(full)
    .resize(size, size, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9 })
    .toBuffer()
  const name = size === 180 ? 'apple-touch-icon' : 'favicon'
  await fs.writeFile(path.join(media, `${name}-nnrg-${size}.png`), png)
  if (size <= 64) icons.push({ size, png })
}

// Browser requests to /favicon.ico should also receive the full logo.
const header = Buffer.alloc(6 + icons.length * 16)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(icons.length, 4)
let offset = header.length
icons.forEach(({ size, png }, i) => {
  const entry = 6 + i * 16
  header[entry] = header[entry + 1] = size
  header.writeUInt16LE(1, entry + 4)
  header.writeUInt16LE(32, entry + 6)
  header.writeUInt32LE(png.length, entry + 8)
  header.writeUInt32LE(offset, entry + 12)
  offset += png.length
})
await fs.writeFile('public/favicon.ico', Buffer.concat([header, ...icons.map(icon => icon.png)]))
await fs.writeFile('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="64" height="64" href="data:image/png;base64,${icons.at(-1).png.toString('base64')}"/></svg>\n`)

if (process.argv.includes('--icons-only')) process.exit(0)

// Use the site's actual Archivo Black font for the two lines over the sky.
const font = await fs.readFile('node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2')
const browser = await chromium.launch(chromiumLaunchOptions())
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })
  await page.setContent(`<!doctype html><style>
    @font-face { font-family: Archivo; src: url(data:font/woff2;base64,${font.toString('base64')}) }
    body { margin: 0; text-align: center; padding-top: 43px; font: 93px/.86 Archivo; letter-spacing: -.015em; }
    div { background: linear-gradient(#160404, #7d0504 46%, #de0301); background-clip: text; color: transparent; }
    img { position: absolute; left: 28px; top: 28px; width: 108px; background: white;
          border-radius: 14px; padding: 8px; box-shadow: 0 3px 12px #15386730; }
  </style>
  <div>NNRG</div><div>TECH FEST 2027</div>
  <img alt="" src="data:image/png;base64,${(await fs.readFile(logo)).toString('base64')}">`)
  await page.evaluate(async () => { await document.fonts.ready })
  const layer = await sharp(await page.screenshot({ omitBackground: true })).resize(1200).png().toBuffer()
  await sharp(campus)
    .resize(1200, 630, { fit: 'cover', position: 'top' })
    .composite([{ input: layer }])
    .jpeg({ quality: 82, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile(path.join(media, 'nnrg-tech-fest-2027.jpg'))
} finally {
  await browser.close()
}
