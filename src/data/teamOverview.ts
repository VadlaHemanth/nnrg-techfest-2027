import type { TeamPerson, TeamSection } from './types'

export const person = (role: string, name: string | null, sub = '', phone = ''): TeamPerson => ({
  role,
  name,
  sub,
  phone,
})

// Only Leadership and the tab labels are needed in the initial HTML and bundle.
export const LEADERSHIP: TeamSection = {
  key: 'leadership',
  chip: 'Leadership',
  color: '#c49a45',
  left: {
    title: 'Leadership',
    sub: 'Management & Organizing Committee',
    groups: [
      {
        h: 'Patrons & Convener',
        people: [
          person('Chief Patron', 'Sri Nalla Narasimha Reddy', 'Secretary'),
          person('Co-Patron', 'Mr. Nalla Prashanth Reddy', 'Vice Chairman'),
          person('Patron', 'Dr. C. V. Krishna Reddy', 'Director'),
          person('Convener', 'Dr. G. Janardhana Raju', 'Dean, School of Engineering'),
        ],
      },
    ],
  },
  right: {
    title: 'Leadership',
    sub: 'Co-Conveners',
    groups: [
      {
        h: 'Co-Conveners',
        people: [
          person('Co-Convener', 'Dr. K. Rameshwaraiah', 'HOD, CSE'),
          person('Co-Convener', 'Dr. B. Ravi', 'HOD, ECE'),
          person('Co-Convener', 'Mr. K. Sreekanth', 'TPO'),
        ],
      },
    ],
  },
}

export const TEAM_GROUPS = {
  ds: { key: 'ds', chip: 'DS' },
  aiml: { key: 'aiml', chip: 'AI&ML' },
  ece: { key: 'ece', chip: 'ECE' },
  civil: { key: 'civil', chip: 'Civil' },
  hs: { key: 'hs', chip: 'H&S' },
  cse: { key: 'cse', chip: 'CSE' },
} as const
