import layers from './layers.json'

export type Layer = keyof typeof layers.d
type Orientation = keyof typeof layers

export const portrait = '(max-aspect-ratio: 1/1)'

export function imageSet(orientation: Orientation, layer: Layer) {
  const { widths } = layers[orientation][layer]
  const url = (w: number) => `/media/hero-v2/${orientation}-${layer}-${w}.webp`
  // The CSS cover plane can be wider than the screen. Budget extra detail
  // for the façade at peak zoom, while the low-frequency sky stays small.
  const scale = layer === 'building' ? 1.5 : layer === 'ground' ? 1.1 : 0.8
  const ratio = orientation === 'm' ? 9 / 16 : 16 / 9
  return {
    src: url(widths[1]),
    srcSet: widths.map(w => `${url(w)} ${w}w`).join(', '),
    sizes: `(min-aspect-ratio: ${orientation === 'm' ? '9/16' : '16/9'}) ${Math.round(100 * scale)}vw, ${Math.ceil(100 * scale * ratio)}vh`,
  }
}

export function preloadSky() {
  return (['d', 'm'] as const).map(orientation => {
    const { srcSet, sizes } = imageSet(orientation, 'sky')
    const media = orientation === 'm' ? portrait : '(aspect-ratio > 1/1)'
    return `<link rel="preload" as="image" type="image/webp" fetchpriority="high" media="${media}" imagesrcset="${srcSet}" imagesizes="${sizes}" />`
  })
}
