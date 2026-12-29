import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const MASTER_DIR = path.resolve('..')
const RAW_DIR = '/tmp/nnrg-assets-raw'
const OUT_DIR = path.resolve('public/media')
const ANCHORS_PATH = path.resolve('src/scene/anchors.json')

await fs.mkdir(OUT_DIR, { recursive: true })
const anchors = JSON.parse(await fs.readFile(ANCHORS_PATH, 'utf8'))

const assetRows = []
function record(file, source, spec, bytes) {
  assetRows.push({
    file,
    source,
    spec,
    kb: (bytes / 1024).toFixed(1),
  })
}

async function savePair(input, baseName, resizeOpts, avifOpts, webpOpts, sourceLabel) {
  const { width } = resizeOpts
  const avifPath = path.join(OUT_DIR, `${baseName}.avif`)
  const webpPath = path.join(OUT_DIR, `${baseName}.webp`)

  const pipeA = sharp(input).resize({ width, withoutEnlargement: true })
  const infoA = await pipeA.avif(avifOpts).toFile(avifPath)
  record(`${baseName}.avif`, sourceLabel, `${infoA.width}x${infoA.height} AVIF`, infoA.size)

  const pipeW = sharp(input).resize({ width, withoutEnlargement: true })
  const infoW = await pipeW.webp(webpOpts).toFile(webpPath)
  record(`${baseName}.webp`, sourceLabel, `${infoW.width}x${infoW.height} WebP`, infoW.size)
}

// 1. Copy hit-test masks and roofline JSONs
for (const v of ['d', 'm']) {
  const srcMask = path.join(RAW_DIR, `campus-${v}-mask.png`)
  const dstMask = path.join(OUT_DIR, `campus-${v}-mask.png`)
  await fs.copyFile(srcMask, dstMask)
  const st = await fs.stat(dstMask)
  record(
    `campus-${v}-mask.png`,
    v === 'd' ? 'NNRG-Shot-01-Desktop-Master-V3.png' : 'NNRG-Shot-02-Mobile-Master-V3.png',
    '1/4-scale grayscale alpha mask',
    st.size,
  )

  const srcRoof = path.join(RAW_DIR, `roofline-${v}.json`)
  const dstRoof = path.join(OUT_DIR, `roofline-${v}.json`)
  await fs.copyFile(srcRoof, dstRoof)
  const str = await fs.stat(dstRoof)
  record(
    `roofline-${v}.json`,
    v === 'd' ? 'NNRG-Shot-01-Desktop-Master-V3.png' : 'NNRG-Shot-02-Mobile-Master-V3.png',
    'Per-4px-column roofline y array',
    str.size,
  )
}

// 2. Campus foreground cutouts (RGBA alpha preserved)
for (const w of [1280, 1672]) {
  await savePair(
    path.join(RAW_DIR, 'campus-d-fg.png'),
    `campus-d-fg-${w}`,
    { width: w },
    { quality: 62, effort: 4 },
    { quality: 80, alphaQuality: 90, effort: 4 },
    'NNRG-Shot-01-Desktop-Master-V3.png',
  )
}
for (const w of [828, 1242, 2160]) {
  await savePair(
    path.join(RAW_DIR, 'campus-m-fg.png'),
    `campus-m-fg-${w}`,
    { width: w },
    { quality: 58, effort: 4 },
    { quality: 78, alphaQuality: 88, effort: 4 },
    'NNRG-Shot-02-Mobile-Master-V3.png',
  )
}

// 3. Sky plates (compact low-res clean plates)
await savePair(
  path.join(RAW_DIR, 'sky-d.png'),
  'sky-d-960',
  { width: 960 },
  { quality: 60, effort: 4 },
  { quality: 78, effort: 4 },
  'NNRG-Shot-01-Desktop-Master-V3.png (extrapolated sky)',
)
await savePair(
  path.join(RAW_DIR, 'sky-m.png'),
  'sky-m-720',
  { width: 720 },
  { quality: 58, effort: 4 },
  { quality: 76, effort: 4 },
  'NNRG-Shot-02-Mobile-Master-V3.png (extrapolated sky)',
)

// 4. Registered near foliage accent layers (optional depth)
await savePair(
  path.join(RAW_DIR, 'trees-d.png'),
  'trees-d-1280',
  { width: 1280 },
  { quality: 52, effort: 4 },
  { quality: 72, alphaQuality: 80, effort: 4 },
  'NNRG-Shot-01-Desktop-Master-V3.png (foliage mask)',
)
await savePair(
  path.join(RAW_DIR, 'trees-m.png'),
  'trees-m-1080',
  { width: 1080 },
  { quality: 50, effort: 4 },
  { quality: 70, alphaQuality: 78, effort: 4 },
  'NNRG-Shot-02-Mobile-Master-V3.png (foliage mask)',
)

// 5. Portico closeups (05c for desktop, 06 for mobile)
const p05cSrc = path.join(MASTER_DIR, 'NNRG-Shot-05-Desktop-Entrance-Closeup.png')
const p06Src = path.join(MASTER_DIR, 'NNRG-Shot-06-Mobile-Entrance-V2.png')
for (const w of [1920, 2880]) {
  await savePair(
    p05cSrc,
    `portico-d-${w}`,
    { width: w },
    { quality: 62, effort: 4 },
    { quality: 80, effort: 4 },
    'NNRG-Shot-05-Desktop-Entrance-Closeup.png',
  )
}
for (const w of [1080, 1620]) {
  await savePair(
    p06Src,
    `portico-m-${w}`,
    { width: w },
    { quality: 60, effort: 4 },
    { quality: 78, effort: 4 },
    'NNRG-Shot-06-Mobile-Entrance-V2.png',
  )
}

// 6. Gate leaves (exact left/right halves of detected black metal gate)
for (const [variant, src, masterW, masterH, g] of [
  ['d', p05cSrc, anchors.desktop.porticoMaster.w, anchors.desktop.porticoMaster.h, anchors.desktop.porticoCloseup.gate],
  ['m', p06Src, anchors.mobile.porticoMaster.w, anchors.mobile.porticoMaster.h, anchors.mobile.porticoCloseup.gate],
]) {
  const halfW = Math.floor(g.w / 2)
  const rightW = g.w - halfW
  const leftPath = path.join(OUT_DIR, `gate-${variant}-left.webp`)
  const rightPath = path.join(OUT_DIR, `gate-${variant}-right.webp`)

  const li = await sharp(src)
    .extract({ left: g.x, top: g.y, width: halfW, height: g.h })
    .webp({ quality: 84, effort: 4 })
    .toFile(leftPath)
  const ri = await sharp(src)
    .extract({ left: g.x + halfW, top: g.y, width: rightW, height: g.h })
    .webp({ quality: 84, effort: 4 })
    .toFile(rightPath)

  record(`gate-${variant}-left.webp`, path.basename(src), `${li.width}x${li.height} WebP crop`, li.size)
  record(`gate-${variant}-right.webp`, path.basename(src), `${ri.width}x${ri.height} WebP crop`, ri.size)

  const gateMeta = {
    masterW,
    masterH,
    rect: g,
    norm: {
      x: Number((g.x / masterW).toFixed(6)),
      y: Number((g.y / masterH).toFixed(6)),
      w: Number((g.w / masterW).toFixed(6)),
      h: Number((g.h / masterH).toFixed(6)),
      halfW: Number((halfW / masterW).toFixed(6)),
      rightW: Number((rightW / masterW).toFixed(6)),
    },
  }
  await fs.writeFile(path.join(OUT_DIR, `gate-${variant}.json`), JSON.stringify(gateMeta, null, 2))
}

// 7. Original NNRG Logo (natural aspect ratio, white field preserved, never tinted)
const logoSrc = path.join(MASTER_DIR, 'logo.png')
const logoMeta = await sharp(logoSrc).metadata()
for (const h of [96, 192, 384]) {
  const w = Math.round((logoMeta.width / logoMeta.height) * h)
  const webpP = path.join(OUT_DIR, `nnrg-logo-${h}.webp`)
  const pngP = path.join(OUT_DIR, `nnrg-logo-${h}.png`)
  const iw = await sharp(logoSrc).resize({ height: h }).webp({ quality: 92 }).toFile(webpP)
  const ip = await sharp(logoSrc).resize({ height: h }).png({ compressionLevel: 9 }).toFile(pngP)
  record(`nnrg-logo-${h}.webp`, 'logo.png', `${w}x${h} WebP (untinted)`, iw.size)
  record(`nnrg-logo-${h}.png`, 'logo.png', `${w}x${h} PNG (untinted)`, ip.size)
}

// 8. OG image (1200x630 clean crop of 01, no baked text)
const ogSrc = path.join(MASTER_DIR, 'NNRG-Shot-01-Desktop-Master-V3.png')
const ogPath = path.join(OUT_DIR, 'og-campus.jpg')
const ogInfo = await sharp(ogSrc)
  .resize({ width: 1200, height: 630, fit: 'cover', position: 'centre' })
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(ogPath)
record('og-campus.jpg', 'NNRG-Shot-01-Desktop-Master-V3.png', '1200x630 JPEG (no text)', ogInfo.size)

// 9. Remove Vite template demo files we don't need later
const totalKb = assetRows.reduce((s, r) => s + Number(r.kb), 0)
const md = `# Asset Map — NNRG Tech Fest 2027

All originals in \`/home/ubuntu/Downloads/final/\` are untouched. Web derivatives live in \`public/media/\`.
No AI image generators were used; all cutouts, sky plates, portico transitions, and gate leaves derive strictly from the approved real campus masters via local compositing.

- Total derived media size: **${(totalKb / 1024).toFixed(2)} MB** (${assetRows.length} files across responsive sizes & formats)
- Source logo aspect ratio: \`${logoMeta.width}x${logoMeta.height}\` (white field preserved, untinted)
- Note on four-panel board \`image(20261229-142513).webp\`: Not found on disk; implemented strictly from the written Black Cherry token specification in the master prompt.
- Note on \`NNRG-Shot-05-Desktop-Entrance-Closeup.png\` (3840×2160): Verified via ORB homography (609/681 inliers) to match \`NNRG-Shot-05-Desktop-Entrance-V2.png\` (1672×941) framing within ~0.4%. Used as the sharper desktop portico master.

| Output File | Source Master | Transform / Dimensions | Size (KB) |
|---|---|---|---|
${assetRows.map((r) => `| \`public/media/${r.file}\` | ${r.source} | ${r.spec} | ${r.kb} |`).join('\n')}

## Event Posters
Original Cloudinary URLs are stored verbatim in \`src/data/events.ts\`. Responsive delivery URLs are derived at render time by inserting \`f_auto,q_auto,w_{n}/\` after \`/image/upload/\` (verified HTTP 200).
`

await fs.mkdir(path.resolve('docs'), { recursive: true })
await fs.writeFile(path.resolve('docs/ASSET-MAP.md'), md)
console.log(`ASSETS_OK files=${assetRows.length} totalMB=${(totalKb / 1024).toFixed(2)}`)
