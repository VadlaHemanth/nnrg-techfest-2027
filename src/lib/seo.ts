import { DEPARTMENTS, getDepartment } from '@/data/departments'
import { EVENTS, getEventById } from '@/data/events'
import { SITE } from '@/data/site'
import type { FestEvent } from '@/data/types'

export const origin = 'https://nnrgtechfest.pages.dev'
const shareImage = origin + '/media/nnrg-tech-fest-2027-hero.jpg'
const shareAlt = 'NNRG Tech Fest 2027 above the NNRG Integrated Campus entrance in Hyderabad, with the institution logo.'

// Pages serves directory indexes at the trailing-slash URL.
export const indexPaths = [
  '/',
  '/events/',
  ...DEPARTMENTS.map(d => `/departments/${d.id}/`),
  ...EVENTS.map(e => `/events/${e.id}/`),
]

export function pagePath(url: string) {
  const path = url.split(/[?#]/, 1)[0].replace(/\/?$/, '/')
  return path === '/saved/' || indexPaths.includes(path) ? path : '/404'
}

// Only serialize confirmed date labels with an explicitly listed venue.
// No default date, start time, ticket availability or pricing assumptions.
const dates: Record<string, { startDate: string; endDate?: string }> = {
  '29–30 Jan 2027': { startDate: '2027-01-29', endDate: '2027-01-30' },
  '14 Feb 2027': { startDate: '2027-02-14' },
  'Feb 26, 2027': { startDate: '2027-02-26' },
}

function eventSchema(event: FestEvent, url: string) {
  const date = event.date && dates[event.date]
  if (!date || !event.venue) return
  return {
    '@type': 'Event',
    name: event.name,
    url,
    ...date,
    image: `${origin}/media/posters/${event.id}.webp`,
    location: { '@type': 'Place', name: event.venue, address: SITE.addressFull },
  }
}

function pageInfo(path: string) {
  if (path === '/404') return {
    title: `Page not found — ${SITE.title}`,
    description: `This page does not exist. Browse the ${SITE.title} event catalogue.`,
  }
  if (path === '/saved/') return {
    title: `Saved Events — ${SITE.title}`,
    description: `Review your bookmarked ${SITE.title} events on this device.`,
  }

  const url = origin + path
  const [, section, id] = path.split('/')
  const event = section === 'events' ? getEventById(id) : undefined
  const dept = getDepartment(event?.dept ?? id)
  let title = `${SITE.title} | Student Events in Hyderabad`
  let description: string = SITE.description
  const trail: { name: string; item: string }[] = [{ name: SITE.title, item: origin + '/' }]
  if (section) {
    title = `All Events — ${SITE.title}`
    description = `Explore ${EVENTS.length} events across six departments at ${SITE.title} in Hyderabad. Find team sizes, entry fees and registration links.`
    trail.push({ name: 'Events', item: origin + '/events/' })
  }
  if (dept) {
    title = `${dept.fullName} Events — ${SITE.title}`
    description = `${dept.fullName} at ${SITE.title} in Hyderabad. ${dept.description}`
    trail.push({ name: dept.fullName, item: `${origin}/departments/${dept.id}/` })
    if (event) {
      title = `${event.name} (${dept.name}) — ${SITE.title}`
      const facts = [event.date, event.venue, event.team, event.fee].filter(Boolean).join(' · ')
      description = `${event.name} with ${dept.fullName} at ${SITE.title} in Hyderabad. ` +
        (facts || 'Find registration instructions and the official event form.')
      trail.push({ name: event.name, item: url })
    }
  }

  const site = { '@type': 'WebSite', '@id': origin + '/#website', name: SITE.title, url: origin + '/' }
  const page = {
    '@context': 'https://schema.org',
    '@type': section && !event ? 'CollectionPage' : 'WebPage',
    name: title, url, description,
    isPartOf: site,
    ...(!section && {
      about: {
        '@type': 'EducationalOrganization', name: SITE.institution,
        logo: origin + '/media/nnrg-logo-384.png', address: SITE.addressFull,
      },
      image: shareImage,
    }),
    ...(event && { mainEntity: eventSchema(event, url) }),
    ...(section && {
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map((step, i) => ({ '@type': 'ListItem', position: i + 1, ...step })),
      },
    }),
  }
  return { title, description, url, page }
}

type HeadTag = {
  tag: 'title' | 'meta' | 'link' | 'script'
  attrs?: Record<string, string>
  text?: string
}

// SSR and in-app navigation (including detail dialogs) use the same head.
export function headTags(path: string): HeadTag[] {
  const { title, description, url, page } = pageInfo(path)
  const tags: HeadTag[] = [
    { tag: 'title', text: title },
    { tag: 'meta', attrs: { name: 'description', content: description } },
    { tag: 'meta', attrs: { name: 'robots', content: url ? 'max-image-preview:large' : 'noindex' } },
  ]
  if (!url) return tags

  tags.push({ tag: 'link', attrs: { rel: 'canonical', href: url } })
  const social = {
    'og:site_name': SITE.title,
    'og:type': 'website',
    'og:url': url,
    'og:title': title,
    'og:description': description,
    'og:image': shareImage,
    'og:image:type': 'image/jpeg',
    'og:image:width': '1920',
    'og:image:height': '1080',
    'og:image:alt': shareAlt,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': shareImage,
    'twitter:image:alt': shareAlt,
  }
  for (const [key, content] of Object.entries(social)) {
    tags.push({ tag: 'meta', attrs: { [key.startsWith('og:') ? 'property' : 'name']: key, content } })
  }
  tags.push({
    tag: 'script',
    attrs: { type: 'application/ld+json' },
    text: JSON.stringify(page).replace(/</g, '\\u003c'),
  })
  return tags
}
