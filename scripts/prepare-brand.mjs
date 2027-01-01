import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

// Build the icons and link preview from the same untinted artwork and campus
// photograph as the page. The checked-in derivatives also work without masters.
const media = path.resolve('public/media')
const masters = process.env.NNRG_BRAND_SOURCE_DIR
const logo = masters ? path.join(masters, 'logo.png') : path.join(media, 'nnrg-logo-384.png')
// Retain the institution artwork on a white enamel face. Leave space
// for the crest, subtitle and an asymmetric highlight on the cherry rim.
const bezel = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="edge" x2=".4" y2="1">
      <stop stop-color="#ff9580"/><stop offset=".22" stop-color="#eb160d"/>
      <stop offset=".68" stop-color="#77001b"/><stop offset="1" stop-color="#fc2920"/>
    </linearGradient>
    <linearGradient id="inner" x2=".55" y2="1">
      <stop stop-color="#8e0019"/><stop offset=".6" stop-color="#e90c09"/>
      <stop offset="1" stop-color="#ff9a70"/>
    </linearGradient>
    <radialGradient id="face">
      <stop offset=".95" stop-color="#fff"/><stop offset="1" stop-color="#fae0d9"/>
    </radialGradient>
  </defs>
  <circle cx="256" cy="256" r="256" fill="url(#edge)"/>
  <circle cx="256" cy="256" r="248" stroke="white" stroke-opacity=".6" stroke-width="2" fill="none"/>
  <circle cx="256" cy="256" r="238" fill="url(#inner)"/>
  <circle cx="256" cy="256" r="226" fill="url(#face)" stroke="#fff" stroke-width="3"/>
  <path d="M56 116 A244 244 0 0 1 254 12 Q116 38 56 116" fill="#fff" opacity=".8"/>
  <path d="M465 379 A244 244 0 0 1 271 500 Q389 475 465 379" fill="#ffd5a3"/>
  <path d="M117 34 Q119 58 143 60 Q119 62 117 86 Q115 62 91 60 Q115 58 117 34" fill="#fff"/>
</svg>`)
const art = await sharp(logo).resize(760).png().toBuffer()
const face = await sharp(bezel).composite([{ input: art, gravity: 'centre', blend: 'multiply' }]).png().toBuffer()
const icons = []
for (const size of [16, 32, 64, 192, 180, 512]) {
  const png = await sharp(face)
    .resize(size, size, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: size >= 180 })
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

if (!process.argv.includes('--icons-only')) await import('./capture-social.mjs')
