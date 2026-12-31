export const portrait = '(max-aspect-ratio: 4/5)'
export const landscape = '(min-aspect-ratio: 4/5)'

export const HERO_MEDIA = {
  d: {
    baseAvif: '/media/campus-d-1280.avif 1280w, /media/campus-d-1672.avif 1672w',
    baseWebp: '/media/campus-d-1280.webp 1280w, /media/campus-d-1672.webp 1672w',
    baseSrc: '/media/campus-d-1672.webp',
    porticoAvif: '/media/portico-d-1920.avif 1920w, /media/portico-d-2880.avif 2880w',
    porticoWebp: '/media/portico-d-1920.webp 1920w, /media/portico-d-2880.webp 2880w',
    porticoSrc: '/media/portico-d-1920.webp',
    skyMask: '/media/campus-d-sky-mask.png',
    sizes: '(min-aspect-ratio: 16/9) 100vw, 178vh',
    porticoSizes: '100vw',
  },
  m: {
    baseAvif: '/media/campus-m-828.avif 828w, /media/campus-m-1242.avif 1242w, /media/campus-m-2160.avif 2160w',
    baseWebp: '/media/campus-m-828.webp 828w, /media/campus-m-1242.webp 1242w, /media/campus-m-2160.webp 2160w',
    baseSrc: '/media/campus-m-1242.webp',
    porticoAvif: '/media/portico-m-1080.avif 1080w, /media/portico-m-1620.avif 1620w',
    porticoWebp: '/media/portico-m-1080.webp 1080w, /media/portico-m-1620.webp 1620w',
    porticoSrc: '/media/portico-m-1080.webp',
    skyMask: '/media/campus-m-sky-mask.png',
    sizes: '100vw',
    porticoSizes: '100vw',
  },
} as const

export function preloadHero() {
  return [
    `<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="${landscape}" imagesrcset="${HERO_MEDIA.d.baseAvif}" imagesizes="${HERO_MEDIA.d.sizes}" />`,
    `<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="${portrait}" imagesrcset="${HERO_MEDIA.m.baseAvif}" imagesizes="${HERO_MEDIA.m.sizes}" />`,
  ]
}
