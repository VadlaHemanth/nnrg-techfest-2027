import path from 'node:path'
import sharp from 'sharp'

const masters = process.env.NNRG_MASTERS || path.resolve("..")

// Preserve the supplied medium compositions for the About section.
for (const [key, shot, width] of [
  ['d', '03-Desktop', 1216],
  ['m', '04-Mobile', 900],
]) {
  const input = path.join(masters, `NNRG-Shot-${shot}-Medium-V3.png`)
  const photo = sharp(input).resize({ width, withoutEnlargement: true })
  const stem = `public/media/about-${key}`
  await photo.clone().webp({ quality: 85 }).toFile(`${stem}.webp`)
  await photo.avif({ quality: 65, effort: 4 }).toFile(`${stem}.avif`)
}
