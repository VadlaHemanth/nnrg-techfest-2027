import type { TeamPerson, TeamSection } from './types'

const P = (role: string, name: string | null, sub = '', phone = ''): TeamPerson => ({
  role,
  name,
  sub,
  phone,
})
const hod = (name: string | null, dept: string): TeamPerson => P('HOD', name, dept)
const prof = (name: string | null, dept: string): TeamPerson => P('Asst. Prof.', name, dept)
const stu = (name: string | null, phone: string, sub = ''): TeamPerson => P('Coordinator', name, sub, phone)
const stuY = (year: string, name: string | null, phone: string, sub = ''): TeamPerson =>
  P(`${year} Year`, name, sub, phone)

/**
 * Exact team directory from the live site (SECTIONS literal).
 * Null names render as "–" avatar + "To be announced" matching the live site verbatim.
 */
export const TEAM_SECTIONS: readonly TeamSection[] = [
  {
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
            P('Chief Patron', 'Sri Nalla Narasimha Reddy', 'Secretary'),
            P('Co-Patron', 'Mr. Nalla Prashanth Reddy', 'Vice Chairman'),
            P('Patron', 'Dr. C. V. Krishna Reddy', 'Director'),
            P('Convener', 'Dr. G. Janardhana Raju', 'Dean, School of Engineering'),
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
            P('Co-Convener', 'Dr. K. Rameshwaraiah', 'HOD, CSE'),
            P('Co-Convener', 'Dr. B. Ravi', 'HOD, ECE'),
            P('Co-Convener', 'Mr. K. Sreekanth', 'TPO'),
          ],
        },
      ],
    },
  },
  {
    key: 'ds',
    chip: 'DS',
    color: '#00a3a3',
    left: {
      title: 'CSE \u2013 DS Department',
      sub: 'Faculty & Student Coordinators',
      groups: [
        {
          h: 'Faculty',
          people: [
            hod('Mrs. V. Indrani', 'Department of CSE \u2013 Data Science'),
            prof('Mrs. Priyanka Pandarinath', 'Department of CSE \u2013 Data Science'),
          ],
        },
      ],
    },
    right: {
      title: 'CSE \u2013 DS Department',
      sub: 'Student Coordinators',
      groups: [
        {
          h: 'Student Coordinators',
          people: [
            stu('T. Shiva Kumar', '9492321403'),
            stu('P. Deekshith', '7981534585'),
            stu('P. Mokshitha', '9676019569'),
          ],
        },
      ],
    },
  },
  {
    key: 'aiml',
    chip: 'AI&ML',
    color: '#7c4dff',
    left: {
      title: 'CSE \u2013 AI&ML Department',
      sub: 'Faculty & Student Coordinators',
      groups: [
        {
          h: 'Faculty',
          people: [
            hod('Dr. G. Sravan Kumar', 'Department of CSE \u2013 AI&ML'),
            prof('Mrs. M. Uma Devi', 'Department of CSE \u2013 AI&ML'),
          ],
        },
      ],
    },
    right: {
      title: 'CSE \u2013 AI&ML Department',
      sub: 'Student Coordinators',
      groups: [
        {
          h: 'Student Coordinators',
          people: [
            stuY('III', 'Mr. Gattu Abhinay', '8309030400', 'Registration Web Designer'),
            stuY('III', 'Mr. Billa Pruthvi', '8074574353'),
            stuY('III', 'Mr. Nithish', '9390270079'),
            stuY('III', 'Mr. Abhi Ram', '9492952722'),
          ],
        },
      ],
    },
  },
  {
    key: 'ece',
    chip: 'ECE',
    color: '#e0457b',
    left: {
      title: 'ECE Department',
      sub: 'Faculty & Student Coordinators',
      groups: [
        {
          h: 'Faculty',
          people: [hod('Dr. B. Ravi', 'Department of ECE'), prof(null, 'Department of ECE')],
        },
      ],
    },
    right: {
      title: 'ECE Department',
      sub: 'Student Coordinators',
      groups: [
        {
          h: 'Student Coordinators',
          people: [stu(null, ''), stu(null, ''), stu(null, '')],
        },
      ],
    },
  },
  {
    key: 'civil',
    chip: 'Civil',
    color: '#e8890c',
    left: {
      title: 'Civil Department',
      sub: 'Faculty & Student Coordinators',
      groups: [
        {
          h: 'Faculty',
          people: [
            hod(null, 'Department of Civil Engineering'),
            prof(null, 'Department of Civil Engineering'),
          ],
        },
      ],
    },
    right: {
      title: 'Civil Department',
      sub: 'Student Coordinators',
      groups: [
        {
          h: 'Student Coordinators',
          people: [stu(null, ''), stu(null, ''), stu(null, '')],
        },
      ],
    },
  },
  {
    key: 'hs',
    chip: 'H&S',
    color: '#5f9e1f',
    left: {
      title: 'H&S Department',
      sub: 'Faculty & Student Coordinators',
      groups: [
        {
          h: 'Faculty',
          people: [
            hod(null, 'Department of Humanities & Sciences'),
            prof(null, 'Department of Humanities & Sciences'),
          ],
        },
      ],
    },
    right: {
      title: 'H&S Department',
      sub: 'Student Coordinators',
      groups: [
        {
          h: 'Student Coordinators',
          people: [stu(null, ''), stu(null, ''), stu(null, '')],
        },
      ],
    },
  },
  {
    key: 'cse',
    chip: 'CSE',
    color: '#2f7df6',
    left: {
      title: 'CSE Department',
      sub: 'Faculty & Student Coordinators',
      groups: [
        {
          h: 'Faculty',
          people: [hod('Dr. K. Rameshwaraiah', 'Department of CSE'), prof(null, 'Department of CSE')],
        },
      ],
    },
    right: {
      title: 'CSE Department',
      sub: 'Student Coordinators',
      groups: [
        {
          h: 'Student Coordinators',
          people: [stu(null, ''), stu(null, ''), stu(null, '')],
        },
      ],
    },
  },
] as const
