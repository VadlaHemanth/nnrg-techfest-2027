import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const MASTER_DIR = process.env.NNRG_BRAND_SOURCE_DIR || path.resolve('/home/ubuntu/Downloads/final')
const OUT_DIR = path.resolve('public/media')
const DARK_SRC = path.join(MASTER_DIR, 'darkmode logo.png')
const LIGHT_SRC = path.join(MASTER_DIR, 'logo.png')

await fs.mkdir(OUT_DIR, { recursive: true })

// 1. Trimmed dark-mode logo: removes only surplus top/bottom black margins while preserving
// exact original art, lettering, crest, and the 1.2887:1 natural aspect ratio of light logo.png.
const darkCropped = sharp(DARK_SRC).extract({ left: 19, top: 202, width: 2026, height: 1572 })
for (const width of [96, 192, 384]) {
  await darkCropped
    .clone()
    .resize({ width, kernel: 'lanczos3' })
    .webp({ quality: 90, effort: 6 })
    .toFile(path.join(OUT_DIR, `nnrg-logo-dark-${width}.webp`))
  await darkCropped
    .clone()
    .resize({ width, kernel: 'lanczos3' })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, `nnrg-logo-dark-${width}.png`))
}

// 2. Locate exact upper-left circular crest emblem (flame + NR circle + book + Learn to Lead)
async function findEmblem(filePath, isDark) {
  const { data, info } = await sharp(filePath).raw().toBuffer({ resolveWithObject: true })
  const xEnd = Math.floor(info.width * 0.37)
  const yEnd = Math.floor(info.height * 0.5)
  const isInk = (x, y) => {
    const i = (y * info.width + x) * info.channels
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    return isDark ? r > 32 || g > 32 || b > 32 : r < 235 || g < 235 || b < 235
  }
  const rowCount = new Array(yEnd).fill(0)
  for (let y = 0; y < yEnd; y++) {
    for (let x = 0; x < xEnd; x++) {
      if (isInk(x, y)) rowCount[y]++
    }
  }
  let startY = 0
  while (startY < yEnd && rowCount[startY] < 3) startY++
  let endY = startY
  let emptyRun = 0
  for (let y = startY; y < yEnd; y++) {
    if (rowCount[y] < 3) {
      emptyRun++
      if (emptyRun >= 8 && y > startY + info.height * 0.2) {
        endY = y - emptyRun
        break
      }
    } else {
      emptyRun = 0
      endY = y
    }
  }
  const colCount = new Array(xEnd).fill(0)
  for (let x = 0; x < xEnd; x++) {
    for (let y = startY; y <= endY; y++) {
      if (isInk(x, y)) colCount[x]++
    }
  }
  let startX = 0
  while (startX < xEnd && colCount[startX] < 3) startX++
  let endX = startX
  let cEmpty = 0
  for (let x = startX; x < xEnd; x++) {
    if (colCount[x] < 3) {
      cEmpty++
      if (cEmpty >= 12 && x > startX + info.width * 0.14) {
        endX = x - cEmpty
        break
      }
    } else {
      cEmpty = 0
      endX = x
    }
  }
  const sx = Math.max(0, startX + 2)
  const sy = Math.max(0, startY + 2)
  const idx = (sy * info.width + sx) * info.channels
  const bg = isDark
    ? { r: data[idx], g: data[idx + 1], b: data[idx + 2], alpha: 1 }
    : { r: 255, g: 255, b: 255, alpha: 1 }
  return { minX: startX, minY: startY, w: endX - startX, h: endY - startY, bg }
}

async function buildFaviconSet(filePath, isDark, name) {
  const box = await findEmblem(filePath, isDark)
  const diag = Math.hypot(box.w, box.h)
  const side = Math.ceil(diag / 0.85)
  const emblemBuf = await sharp(filePath)
    .extract({
      left: Math.max(0, box.minX - 2),
      top: Math.max(0, box.minY - 2),
      width: box.w + 4,
      height: box.h + 4,
    })
    .toBuffer()
  const emMeta = await sharp(emblemBuf).metadata()
  const square = await sharp({
    create: { width: side, height: side, channels: 4, background: box.bg },
  })
    .composite([
      {
        input: emblemBuf,
        left: Math.floor((side - emMeta.width) / 2),
        top: Math.floor((side - emMeta.height) / 2),
      },
    ])
    .png()
    .toBuffer()

  for (const sz of [64, 192]) {
    const mask = Buffer.from(
      `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" xmlns="http://www.w3.org/2000/svg"><circle cx="${sz / 2}" cy="${sz / 2}" r="${sz / 2}" fill="#fff"/></svg>`,
    )
    const resized = await sharp(square)
      .resize(sz, sz, { kernel: 'lanczos3' })
      .ensureAlpha()
      .png()
      .toBuffer()
    const masked = sharp(resized).composite([{ input: mask, blend: 'dest-in' }])
    await masked.clone().png({ compressionLevel: 9 }).toFile(path.join(OUT_DIR, `favicon-${name}-${sz}.png`))
    if (sz === 192) {
      await masked.clone().webp({ quality: 92, effort: 6 }).toFile(path.join(OUT_DIR, `favicon-${name}.webp`))
    }
  }

  const aSide = Math.ceil(Math.max(box.w, box.h) / 0.78)
  const aSquare = await sharp({
    create: { width: aSide, height: aSide, channels: 4, background: box.bg },
  })
    .composite([
      {
        input: emblemBuf,
        left: Math.floor((aSide - emMeta.width) / 2),
        top: Math.floor((aSide - emMeta.height) / 2),
      },
    ])
    .png()
    .toBuffer()
  await sharp(aSquare)
    .resize(180, 180, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, `apple-touch-icon-${name}.png`))

  if (isDark) {
    await fs.copyFile(path.join(OUT_DIR, 'favicon-dark-64.png'), path.join(OUT_DIR, 'favicon-circle-64.png'))
    await fs.copyFile(path.join(OUT_DIR, 'favicon-dark-192.png'), path.join(OUT_DIR, 'favicon-circle-192.png'))
    await fs.copyFile(path.join(OUT_DIR, 'favicon-dark.webp'), path.join(OUT_DIR, 'favicon-circle.webp'))
  }
}

await buildFaviconSet(LIGHT_SRC, false, 'light')
await buildFaviconSet(DARK_SRC, true, 'dark')
console.log('Brand dark/light logos & circular favicons regenerated in public/media/.')
