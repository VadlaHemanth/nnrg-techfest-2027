import path from 'node:path'
import sharp from 'sharp'

// Keep every photographed pixel on one plane. Only the live type needs a silhouette.
const masters = process.env.NNRG_MASTERS || path.resolve('..')
for (const [key, shot, widths] of [
  ['d', '01-Desktop', [1280, 1672]],
  ['m', '02-Mobile', [828, 1242, 2160]],
]) {
  const input = path.join(masters, `NNRG-Shot-${shot}-Master-V3.png`)
  const stem = `public/media/campus-${key}`
  const { data, info } = await sharp(`${stem}-fg-${widths.at(-1)}.webp`)
    .extractChannel('alpha')
    .negate()
    .raw()
    .toBuffer({ resolveWithObject: true })
  // White sky in the alpha channel, no colour information from the edge of the cutout.
  await sharp({ create: { width: info.width, height: info.height, channels: 3, background: 'white' } })
    .joinChannel(data, { raw: info })
    .png({ palette: true })
    .toFile(`${stem}-sky-mask.png`)
  for (const width of widths) {
    const photo = sharp(input).resize({ width })
    await photo.clone().webp({ quality: 84 }).toFile(`${stem}-${width}.webp`)
    await photo.avif({ quality: 64, effort: 4 }).toFile(`${stem}-${width}.avif`)
  }
}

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
