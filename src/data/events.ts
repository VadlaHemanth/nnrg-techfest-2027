import type { DeptId, FestEvent } from './types'

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

interface RawEvent {
  dept: DeptId
  name: string
  // Permanent ticket suffix. Assign a distinct acronym within each department.
  acronym: string
  poster: string
  registerUrl: string
}

/**
 * Exact event order, names, Cloudinary poster URLs, and external registration URLs
 * from https://aiml-ds-lander-2027-tech-fest.vercel.app/ (31 events total).
 */
const RAW_EVENTS: readonly RawEvent[] = [
  // CSE (8)
  {
    dept: 'cse',
    name: 'Paper Presentation',
    acronym: 'PP',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797669332/papercse_izu28j.webp',
    registerUrl: 'https://nnrg-tech-fest-cse-paperpresentatio.vercel.app',
  },
  {
    dept: 'cse',
    name: 'Pro Champs',
    acronym: 'PC',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797669116/prochamps_h6ltfx.webp',
    registerUrl: 'https://nnrg-tech-fest-cse-prochamps-2027.vercel.app',
  },
  {
    dept: 'cse',
    name: 'App Expo',
    acronym: 'AE',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797664691/2d843203-9664-4092-9fb1-ad32877964f2_o6lumw.png',
    registerUrl: 'https://nnrg-tech-fest-cse-appexpo-2027.vercel.app',
  },
  {
    dept: 'cse',
    name: 'Mind Freak',
    acronym: 'MF',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797669021/mindfreak_azfmgv.webp',
    registerUrl: 'https://nnrg-tech-fest-cse-mindfreak-2027.vercel.app',
  },
  {
    dept: 'cse',
    name: 'Esports',
    acronym: 'ES',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797665139/54b56354-a9f3-4866-8b36-b3fc3a838a5c_gp0qji.png',
    registerUrl: 'https://nnrg-tech-fest-cse-esports-2027.vercel.app',
  },
  {
    dept: 'cse',
    name: 'TechNova',
    acronym: 'TN',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797668718/NNRG_Tech_Nova_2027__Neon_Future_Fest_ddqynm.png',
    registerUrl: 'https://nnrg-tech-fest-cse-technova-2027.vercel.app',
  },
  {
    dept: 'cse',
    name: 'Tech Trio',
    acronym: 'TT',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797668427/NNRG_Tech_Fest_2027__Tech_Trio_gre0ox.png',
    registerUrl: 'https://nnrg-tech-fest-cse-techtrio-2027.vercel.app',
  },
  {
    dept: 'cse',
    name: 'Cluetron',
    acronym: 'CL',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797703440/cluetron2027_y7rcsw.webp',
    registerUrl: 'https://nnrg-tech-fest-cse-cluetron-2027.vercel.app',
  },
  // CSE (AI & ML) (6)
  {
    dept: 'aiml',
    name: 'Speak Sphere',
    acronym: 'SS',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797139235/SPEAKSPHERE_fyoyza.png',
    registerUrl: 'https://nnrg-tech-fest-ai-ml-speaksphere-20.vercel.app/',
  },
  {
    dept: 'aiml',
    name: 'Tech Titans',
    acronym: 'TT',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797139856/WhatsApp_Image_2026-12-13_at_11.00.21_AM_fqqku1.jpg',
    registerUrl: 'https://nnrg-tech-fest-ai-ml-techtians-2027.vercel.app/',
  },
  {
    dept: 'aiml',
    name: 'Idea2App',
    acronym: 'I2A',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797140113/WhatsApp_Image_2026-12-13_at_11.04.39_AM_pn1wvt.jpg',
    registerUrl: 'https://nnrg-tech-fest-ai-ml-idea2app-2027.vercel.app/',
  },
  {
    dept: 'aiml',
    name: 'Paper Presentation',
    acronym: 'PP',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797141129/a749b679-c34f-467b-937a-f3dc4307786a_lpyf6c.png',
    registerUrl: 'https://nnrg-tech-fest-ai-ml-paperpresentat.vercel.app/',
  },
  {
    dept: 'aiml',
    name: 'Battle Grounds NNRG',
    acronym: 'BGN',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797788996/nnrgbattle_uh9zq3.png',
    registerUrl: 'https://nnrg-tech-fest-ai-ml-battlegrounds.vercel.app/',
  },
  {
    dept: 'aiml',
    name: 'CodeMania',
    acronym: 'CM',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797140606/WhatsApp_Image_2026-12-13_at_11.12.35_AM_wgnusm.jpg',
    registerUrl: 'https://nnrg-tech-fest-ai-ml-codemania-2027-ochre.vercel.app/',
  },
  // CSE (DS) (6)
  {
    dept: 'ds',
    name: 'Code Diffuse',
    acronym: 'CD',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797138187/WhatsApp_Image_2026-12-13_at_10.10.53_AM_rrf6yq.jpg',
    registerUrl: 'https://nnrg-tech-fest-ds-codediffuse-2027.vercel.app/',
  },
  {
    dept: 'ds',
    name: 'Imposter.exe',
    acronym: 'IE',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797138637/WhatsApp_Image_2026-12-13_at_10.39.52_AM_dcuwus.jpg',
    registerUrl: 'https://nnrg-tech-fest-ds-imposterexe-2027.vercel.app/',
  },
  {
    dept: 'ds',
    name: 'Paper Presentation',
    acronym: 'PP',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797137999/WhatsApp_Image_2026-12-13_at_10.29.23_AM_kalyej.jpg',
    registerUrl: 'https://nnrg-tech-fest-ds-paperpresentation.vercel.app/',
  },
  {
    dept: 'ds',
    name: 'C Hunt',
    acronym: 'CH',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797137923/WhatsApp_Image_2026-12-13_at_10.01.56_AM_njzasq.jpg',
    registerUrl: 'https://nnrg-tech-fest-ds-chunt-2027.vercel.app/',
  },
  {
    dept: 'ds',
    name: 'Tech Memes',
    acronym: 'TM',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797135953/WhatsApp_Image_2026-12-10_at_12.45.26_PM_pto2zo.jpg',
    registerUrl: 'https://nnrg-tech-fest-ds-techmemes-2027.vercel.app/',
  },
  {
    dept: 'ds',
    name: 'Tech Tic Tac Toe',
    acronym: 'TTTT',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797137888/WhatsApp_Image_2026-12-10_at_12.45.26_PM_1_lmjrlp.jpg',
    registerUrl: 'https://nnrg-tech-fest-ds-techtictactoe-202.vercel.app/',
  },
  // ECE (6)
  {
    dept: 'ece',
    name: 'Project Expo',
    acronym: 'PE',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797356482/Gemini_Generated_Image_ianalyianalyiana_mepnvi.png',
    registerUrl: 'https://nnrg-tech-fest-ece-projectexpo-2027.vercel.app/',
  },
  {
    dept: 'ece',
    name: 'Paper Presentation',
    acronym: 'PP',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797356405/Gemini_Generated_Image_xjrd95xjrd95xjrd_ormka2.png',
    registerUrl: 'https://nnrg-tech-fest-ece-paperpresentatio.vercel.app/',
  },
  {
    dept: 'ece',
    name: 'Tech Code Strome',
    acronym: 'TCS',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797356319/Gemini_Generated_Image_hmk28chmk28chmk2_djmbpa.png',
    registerUrl: 'https://nnrg-tech-fest-ece-techcodestrome-2.vercel.app',
  },
  {
    dept: 'ece',
    name: 'Knowledge Ninjas',
    acronym: 'KN',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797356172/Gemini_Generated_Image_o9sa7bo9sa7bo9sa_xv955d.png',
    registerUrl: 'https://nnrg-tech-fest-ece-knowledgeninjas.vercel.app',
  },
  {
    dept: 'ece',
    name: 'Treasure Hunt',
    acronym: 'TH',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797355959/Gemini_Generated_Image_lcakz2lcakz2lcak_wxymcv.png',
    registerUrl: 'https://nnrg-tech-fest-ece-treasurehunt-202.vercel.app/',
  },
  {
    dept: 'ece',
    name: 'Tech Tambola',
    acronym: 'TT',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797355865/Gemini_Generated_Image_p9vdxrp9vdxrp9vd_z2p1pw.png',
    registerUrl: 'https://nnrg-tech-fest-ece-techtambola-2027.vercel.app/',
  },
  // Civil (3)
  {
    dept: 'civil',
    name: 'Paper Presentation',
    acronym: 'PP',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797703546/papercivil_gsmncy.webp',
    registerUrl: 'https://nnrg-tech-fest-civil-paperpresentat.vercel.app',
  },
  {
    dept: 'civil',
    name: 'Cadathon',
    acronym: 'CA',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797703296/cadathon_tia92q.webp',
    registerUrl: 'https://nnrg-tech-fest-civil-cadathon-2027.vercel.app',
  },
  {
    dept: 'civil',
    name: 'Bridge-O-Mania',
    acronym: 'BOM',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797703071/BRIDGECIVIL_rlxtu8.webp',
    registerUrl: 'https://nnrg-tech-fest-civil-bridgeomania-2.vercel.app',
  },
  // Humanities & Sciences (2)
  {
    dept: 'hs',
    name: 'Poster Presentation',
    acronym: 'PP',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797703796/poster_ginyzo.webp',
    registerUrl: 'https://nnrg-tech-fest-hs-posterpresentatio.vercel.app',
  },
  {
    dept: 'hs',
    name: 'Devinette',
    acronym: 'DV',
    poster: 'https://res.cloudinary.com/djz4ulfhh/image/upload/v1797703885/devinette_u9pmgf.webp',
    registerUrl: 'https://nnrg-tech-fest-hs-devinette-2027.vercel.app',
  },
]

/**
 * Verified metadata extracted from each event's official registration page
 * (docs/source/events/*.txt). Only unambiguously stated fields are listed.
 * Unlisted fields stay undefined so the UI displays EVENT_DETAILS_FALLBACK_NOTE.
 */
const VERIFIED_META: Record<
  string,
  Pick<FestEvent, 'fee' | 'team' | 'date' | 'venue' | 'sourceNote'>
> = {
  'cse-paper-presentation': {
    fee: '₹400 / team',
    team: 'Team of 1–2',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'cse-pro-champs': {
    fee: '₹100',
    team: 'Solo',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'cse-app-expo': {
    fee: '₹200 / team',
    team: 'Team of 2',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'cse-mind-freak': {
    fee: '₹300 / team',
    team: 'Team of 2–3',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'cse-esports': {
    fee: '₹100 / person',
    team: 'Team of 1–4',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'cse-technova': {
    fee: '₹100 / person',
    team: 'Team of 1–2',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'cse-tech-trio': {
    fee: '₹100',
    team: 'Solo',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'cse-cluetron': {
    fee: '₹100 / team',
    team: 'Team of 2',
    date: '29–30 Jan 2027',
    venue: 'NNRG CSE Block',
  },
  'aiml-speak-sphere': {
    fee: '₹100 / person',
    team: 'Individual',
    date: 'Feb 26, 2027',
    venue: 'Seminar Hall',
  },
  'aiml-tech-titans': {
    fee: '₹300 / team',
    team: '1–3 Members',
    date: 'Feb 26, 2027',
    venue: 'Seminar Hall',
  },
  'aiml-idea2app': {
    fee: '₹100 / person',
    team: '1–3 Members',
    date: 'Feb 26, 2027',
    venue: 'T06',
  },
  'aiml-paper-presentation': {
    fee: '₹400 / team',
    team: '1–2 Members',
    date: 'Feb 26, 2027',
    venue: 'T08',
  },
  'aiml-battle-grounds-nnrg': {
    fee: 'Solo ₹100 / Team ₹300',
    team: 'Solo / Squad (1–4)',
    date: '14 Feb 2027',
    venue: 'NNRG Esports Arena · AI & ML Block',
  },
  'aiml-codemania': {
    fee: '₹100 / person',
    team: 'Individual',
    date: 'Feb 26, 2027',
    venue: 'Computer Lab',
  },
  'ds-code-diffuse': {
    fee: '₹100 / person',
    date: '26–27 Feb 2027',
  },
  'ds-imposter-exe': {
    fee: '₹100 / participant',
    team: 'Team of 3',
    date: '26–27 Feb 2027',
  },
  'ds-paper-presentation': {
    fee: '₹400 / team',
    team: '1–3 Members',
    date: '29–30 Jan 2027',
  },
  'ds-c-hunt': {
    fee: '₹200 / team',
    team: '2 Members',
    date: '26–27 Feb 2027',
  },
  'ds-tech-memes': {
    fee: '₹100 / person',
    team: '2 Members',
    date: '26–27 Feb 2027',
  },
  'ds-tech-tic-tac-toe': {
    fee: '₹200 / team',
    team: '3 Members',
    date: '26–27 Feb 2027',
  },
  'ece-project-expo': {
    fee: '₹200 / team',
    team: '1–4 Members',
  },
  'ece-paper-presentation': {
    fee: '₹150 / team',
    team: '1–3 Members',
  },
  'ece-tech-code-strome': {
    fee: '₹200 / team',
    team: '1–2 Members',
  },
  'ece-knowledge-ninjas': {
    fee: '₹200 / team',
    team: '1–2 Members',
  },
  'ece-treasure-hunt': {
    fee: '₹200 / team',
    team: '1–2 Members',
  },
  'ece-tech-tambola': {
    fee: '₹200 / team',
    team: '1–2 Members',
    date: '29–30 Jan 2027',
    venue: 'ECE Block, NNRG Campus',
  },
  'hs-poster-presentation': {
    fee: '₹200 / team',
    team: 'Team of 1–3 Members',
    date: 'February 25, 2027',
  },
  'hs-devinette': {
    fee: '₹50 / team (round 1)',
    team: 'Team of 1–3 Members',
  },
}

export const EVENTS: readonly FestEvent[] = RAW_EVENTS.map((ev, index) => {
  const id = `${ev.dept}-${slugify(ev.name)}`
  const meta = VERIFIED_META[id]
  return {
    id,
    code: `NNRG${ev.dept.toUpperCase()}${ev.acronym}`,
    dept: ev.dept,
    name: ev.name,
    poster: ev.poster,
    registerUrl: ev.registerUrl,
    order: index,
    ...(meta ?? {}),
  }
})

export const EVENT_BY_ID: Readonly<Record<string, FestEvent>> = Object.fromEntries(
  EVENTS.map((e) => [e.id, e]),
)

export const FEATURED_EVENT_ID = 'aiml-speak-sphere'

export function getEventById(id: string | undefined): FestEvent | undefined {
  if (!id || !Object.hasOwn(EVENT_BY_ID, id)) return undefined
  return EVENT_BY_ID[id]
}

export function getEventsByDept(dept: DeptId): FestEvent[] {
  return EVENTS.filter((e) => e.dept === dept)
}

/**
 * Derive a responsive Cloudinary delivery URL while keeping original source URL untouched in data.
 */
export function posterUrl(original: string, width: number): string {
  const marker = '/image/upload/'
  const idx = original.indexOf(marker)
  if (idx === -1) return original
  return `${original.slice(0, idx + marker.length)}f_auto,q_auto,w_${width}/${original.slice(idx + marker.length)}`
}

export const EVENT_DETAILS_FALLBACK_NOTE =
  'Fee, rules and timings are on the official registration page.'
