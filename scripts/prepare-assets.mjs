import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import layers from '../src/scene/layers.json' with { type: 'json' }

// NNRG_MASTERS points to the six unmodified full-size exports outside the repo.
const masters = process.env.NNRG_MASTERS || path.resolve('..')
const out = path.resolve('public/media/hero-v2')
await fs.mkdir(out, { recursive: true })
const sources = {
  d: ['Sky Layer.jpg', 'grass road trees layer.png', 'Building layer.png'],
  m: ['sky layer mobile.jpg', 'grass road tress layer mobile.png', 'building layer mobile.png'],
}
for (const [orientation, files] of Object.entries(sources)) {
  const [w, h] = orientation === 'm' ? [6120, 10880] : [10880, 6120]
  for (const [index, layer] of ['sky', 'ground', 'building'].entries()) {
    const source = sharp(path.join(masters, files[index]))
    const meta = await source.metadata()
    if (meta.width !== w || meta.height !== h || (index > 0 && !meta.hasAlpha)) {
      throw new Error('Unexpected canvas or missing alpha in ' + files[index])
    }
    // Trim only empty bands. The CSS restores their precise position in the
    // shared coordinate system. No segmentation, masks or painted pixels.
    const { widths, top, height } = layers[orientation][layer]
    const trimmed = source.extract({ left: 0, top: h * top, width: w, height: h * height })
    for (const width of widths) {
      const file = [orientation, layer, width].join('-') + '.webp'
      const info = await trimmed.clone().resize({ width })
        .webp({ quality: layer === 'building' ? 88 : 85, smartSubsample: true, alphaQuality: 100, effort: 5 })
        .toFile(path.join(out, file))
      console.log(file, info.width, info.height, info.size)
    }
  }
}
