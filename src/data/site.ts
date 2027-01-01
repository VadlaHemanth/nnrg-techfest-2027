const campus = {
  name: 'Nalla Narasimha Reddy Education Society’s Group of Institutions',
  place: '0x3bcb90cedb836e63:0xae409c5cd6f1ce0c',
  lat: 17.4025142,
  lng: 78.6526669,
}

export const SITE = {
  title: 'NNRG Tech Fest 2027',
  description:
    'NNRG Tech Fest 2027 brings coding contests, expos and quizzes to Nalla Narasimha Reddy Group of Institutions, Hyderabad. Browse January and February event dates.',
  institution: 'Nalla Narasimha Reddy Group of Institutions',
  locationShort: 'Hyderabad, India',
  addressShort: 'Nalla Narasimha Reddy Group of Institutions, Integrated Campus, Hyderabad.',
  addressFull:
    "Nalla Narasimha Reddy Education Society's Group of Institutions, Integrated Campus, Korremula 'X' Road, Via Narapally, Chowdariguda (Vill), Ghatkesar (Mandal), Medchal-Malkajgiri (Dist), Hyderabad — 500088, Telangana, India",
  addressSource: 'https://nnrg.edu.in/',
  mapsUrl:
    'https://www.google.com/maps/place/Nalla+Narasimha+Reddy+Education+Society%E2%80%99s+Group+of+Institutions/@17.4022569,78.6506075,18.5z/data=!4m6!3m5!1s0x3bcb90cedb836e63:0xae409c5cd6f1ce0c!8m2!3d17.4025142!4d78.6526669!16s%2Fm%2F0zrq8db?hl=en-IN&entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D',
  // Google Maps' place embed uses longitude first for the camera centre.
  mapsEmbedUrl: `https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1903!2d${campus.lng}!3d${campus.lat}!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s${encodeURIComponent(campus.place)}!2s${encodeURIComponent(campus.name)}!5e0!3m2!1sen!2sin!5m2!1sen!2sin`,
  hero: {
    kicker: 'Registrations are open',
    headline: 'NNRG TECH FEST 2027',
    lead: 'Six departments. One campus. Code, speak, build and solve, then bring home the win.',
    pills: ['6 departments', 'Pay by UPI', 'Confirmation on WhatsApp'],
  },
  about: {
    eyebrow: 'About the fest',
    title: 'One fest. Six departments.',
    body: 'NNRG Tech Fest 2027 brings students from every department of the Nalla Narasimha Reddy Group of Institutions together to compete in coding, public speaking, app building, puzzles and more.',
    chapters: [
      {
        id: 'institution',
        label: 'Institution',
        heading: 'Nalla Narasimha Reddy Group of Institutions',
        body: 'An integrated campus in Hyderabad bringing together the School of Management Sciences, School of Engineering, and School of Pharmacy.',
        detail:
          'Led by Chief Patron Sri Nalla Narasimha Reddy (Secretary), Co-Patron Mr. Nalla Prashanth Reddy (Vice Chairman), Patron Dr. C. V. Krishna Reddy (Director), and Convener Dr. G. Janardhana Raju (Dean, School of Engineering).',
      },
      {
        id: 'culture',
        label: 'Campus culture',
        heading: 'Six departments on one campus',
        body: 'CSE (AI & ML), CSE (Data Science), Computer Science, Electronics & Communication Engineering, Civil Engineering, and Humanities & Sciences come together under one roof for Tech Fest 2027.',
        detail:
          'Faculty coordinators and student volunteers across departments manage event schedules, UTR verification, and participant WhatsApp groups.',
      },
      {
        id: 'experience',
        label: 'The festival',
        heading: 'Code, speak, build and solve',
        body: 'Choose from 31 events spanning technical paper presentations, coding hunts, public speaking, app expos, structural modeling, quizzes, esports, and poster presentations.',
        detail:
          'Pick an event, pay the exact fee shown on the event page by UPI, submit your Transaction ID (UTR), and receive confirmation from your coordinator on WhatsApp.',
      },
    ],
  },
  howToRegister: {
    eyebrow: 'Simple and transparent',
    title: 'How to register',
    sub: 'Four steps from choosing your event to joining the WhatsApp group.',
    steps: [
      {
        num: '01',
        title: 'Pick your event',
        body: 'Choose your department and open the event you want to join.',
      },
      {
        num: '02',
        title: 'Pay by UPI',
        body: 'Pay the exact fee shown on the event page to the account given there.',
      },
      {
        num: '03',
        title: 'Submit your UTR',
        body: 'Enter your details and the Transaction ID from your payment receipt.',
      },
      {
        num: '04',
        title: 'Get confirmed',
        body: 'Faculty verify your payment, then the coordinator sends you the WhatsApp group link.',
      },
    ],
  },
  nav: [
    { id: 'home', label: 'Home', to: '/' },
    { id: 'departments', label: 'Events', to: '/#departments' },
    { id: 'about', label: 'About', to: '/#about' },
    { id: 'team', label: 'Team', to: '/#team' },
  ],
  footer: {
    copyright: '© 2027 NNRG Tech Fest. All rights reserved.',
    groups: [
      {
        heading: 'Explore',
        links: [
          { label: 'Events', to: '/#departments' },
          { label: 'About', to: '/#about' },
          { label: 'Team', to: '/#team' },
          { label: 'Questions', to: '/#faq' },
        ],
      },
      {
        heading: 'Register',
        links: [
          { label: 'Pick an event', to: '/events/' },
          { label: 'Contact a coordinator', to: '/#team' },
          { label: 'Saved events', to: '/#departments?view=saved' },
        ],
      },
    ],
  },
} as const

export function buildDirectionsUrl(lat: number, lng: number): string {
  const dest = `${campus.lat},${campus.lng}`
  return `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${dest}`
}
