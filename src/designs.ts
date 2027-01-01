import { createContext } from 'react'

export const activeDesigns = { events: __EVENTS_DESIGN__, team: __TEAM_DESIGN__ }
export const Designs = createContext(activeDesigns)
