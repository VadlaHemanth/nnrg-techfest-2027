export type DeptId = 'aiml' | 'ds' | 'cse' | 'ece' | 'civil' | 'hs'

export type DeptIconKey = 'aiml' | 'ds' | 'cse' | 'ece' | 'civil' | 'hs'

export interface Department {
  id: DeptId
  name: string
  fullName: string
  color: string
  expected: number
  icon: DeptIconKey
  description: string
}

export interface FestEvent {
  id: string
  code: string
  dept: DeptId
  name: string
  poster: string
  registerUrl: string
  order: number
  fee?: string
  team?: string
  date?: string
  venue?: string
  sourceNote?: string
}

export interface TeamPerson {
  role: string
  name: string | null
  sub: string
  phone: string
}

export interface TeamGroup {
  h: string
  people: TeamPerson[]
}

export interface TeamPageSpec {
  title: string
  sub: string
  groups: TeamGroup[]
}

export interface TeamSection {
  key: string
  chip: string
  color: string
  left: TeamPageSpec
  right: TeamPageSpec
}

export interface FaqItem {
  id: string
  question: string
  answer: string
}
