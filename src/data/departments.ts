import type { Department, DeptId } from './types'

/**
 * Exact department order from the live rendered site (DEPTS literal).
 * Note: The master brief prose listed CSE first; parity keeps the live rendered order.
 */
export const DEPARTMENTS: readonly Department[] = [
  {
    id: 'aiml',
    name: 'AI & ML',
    fullName: 'CSE (AI & ML)',
    color: '#7c4dff',
    expected: 0,
    icon: 'aiml',
    description: 'Artificial intelligence, machine learning, speaking, coding, and app ideas.',
  },
  {
    id: 'ds',
    name: 'DS',
    fullName: 'CSE (Data Science)',
    color: '#00a3a3',
    expected: 0,
    icon: 'ds',
    description: 'Data science challenges, coding hunts, debugging, memes, and presentations.',
  },
  {
    id: 'cse',
    name: 'CSE',
    fullName: 'Computer Science',
    color: '#2f7df6',
    expected: 0,
    icon: 'cse',
    description: 'Software engineering, app expos, paper presentations, esports, and puzzles.',
  },
  {
    id: 'ece',
    name: 'ECE',
    fullName: 'Electronics & Communication Engineering',
    color: '#e0457b',
    expected: 0,
    icon: 'ece',
    description: 'Project expos, technical quizzes, coding storms, treasure hunts, and tambola.',
  },
  {
    id: 'civil',
    name: 'Civil',
    fullName: 'Civil Engineering',
    color: '#e8890c',
    expected: 0,
    icon: 'civil',
    description: 'Structural modeling, CAD drafting, and civil engineering paper presentations.',
  },
  {
    id: 'hs',
    name: 'H&S',
    fullName: 'Humanities & Sciences',
    color: '#5f9e1f',
    expected: 0,
    icon: 'hs',
    description: 'Poster presentations and analytical riddle challenges across sciences.',
  },
] as const

export const DEPARTMENT_BY_ID: Readonly<Record<DeptId, Department>> = Object.fromEntries(
  DEPARTMENTS.map((d) => [d.id, d]),
) as Record<DeptId, Department>

export function getDepartment(id: string | undefined): Department | undefined {
  if (!id || !Object.hasOwn(DEPARTMENT_BY_ID, id)) return undefined
  return (DEPARTMENT_BY_ID as Record<string, Department | undefined>)[id]
}
