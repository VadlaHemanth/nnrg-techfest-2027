import { activeDesigns } from '@/designs'

function choice(value: string | null, fallback: number) {
  return value && /^[1-5]$/.test(value) ? Number(value) : fallback
}

export function readDesigns(search: string) {
  const params = new URLSearchParams(search)
  return {
    events: choice(params.get('eventsDesign'), activeDesigns.events),
    team: choice(params.get('teamDesign'), activeDesigns.team),
  }
}

// The frame's router only sees the site's own filters and anchors.
export function siteUrl(href: string) {
  const url = new URL(href)
  for (const key of ['designs', 'eventsDesign', 'teamDesign', 'phone']) url.searchParams.delete(key)
  return url.href
}

export function previewUrl(
  href: string, designs: typeof activeDesigns, theme: string, phone: boolean,
) {
  const url = new URL(href)
  url.searchParams.set('designs', '1')
  url.searchParams.set('eventsDesign', String(designs.events))
  url.searchParams.set('teamDesign', String(designs.team))
  url.searchParams.set('theme', theme)
  if (phone) url.searchParams.set('phone', '1')
  else url.searchParams.delete('phone')
  return url.href
}

export function releaseCommand({ events, team }: typeof activeDesigns, target: 'desktop' | 'terminal' = 'terminal') {
  if (target === 'desktop') return `./deploy-designs ${events} ${team} ${__PREVIEW_REVISION__}`
  return `npm run release:designs -- ${events} ${team} --deploy ${__PREVIEW_REVISION__}`
}
