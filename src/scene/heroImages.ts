export const portrait = '(max-aspect-ratio: 4/5)'
export const landscape = '(min-aspect-ratio: 4/5)'

export const HERO_MEDIA = {
  d: {
    baseAvif: '/media/campus-d-1280.avif 1280w, /media/campus-d-1672.avif 1672w',
    baseWebp: '/media/campus-d-1280.webp 1280w, /media/campus-d-1672.webp 1672w',
    baseSrc: '/media/campus-d-1672.webp',
    skyMask: '/media/campus-d-sky-mask.png',
    sizes: '(min-aspect-ratio: 16/9) 100vw, 178vh',
  },
  m: {
    baseAvif: '/media/campus-m-828.avif 828w, /media/campus-m-1242.avif 1242w, /media/campus-m-2160.avif 2160w',
    baseWebp: '/media/campus-m-828.webp 828w, /media/campus-m-1242.webp 1242w, /media/campus-m-2160.webp 2160w',
    baseSrc: '/media/campus-m-1242.webp',
    skyMask: '/media/campus-m-sky-mask.png',
    sizes: '100vw',
  },
} as const

export function preloadHero() {
  return [
    `<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="${landscape}" imagesrcset="${HERO_MEDIA.d.baseAvif}" imagesizes="${HERO_MEDIA.d.sizes}" />`,
    `<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="${portrait}" imagesrcset="${HERO_MEDIA.m.baseAvif}" imagesizes="${HERO_MEDIA.m.sizes}" />`,
  ]
}
