import { useEffect, useRef, useState } from 'react'
import { loadGlassDialog } from '@/components/ui/Dialog'
import { Tabs } from '@/components/ui/Tabs'
import { LEADERSHIP, TEAM_GROUPS } from '@/data/teamOverview'
import type { TeamSection as DirectoryPage } from '@/data/types'
import { useNearViewport } from '@/hooks/useNearViewport'
import { useGlassActive } from '@/lib/glassReady'
import { TeamMotionSpread } from './TeamMotionSpread'
import './team.css'

const groups = [LEADERSHIP, ...Object.values(TEAM_GROUPS)]
const options = groups.map(({ key, chip }) => ({ value: key, label: chip }))

// Keep the last selection for a return from Saved/Register in this document.
// No extra history entries, URL changes or storage of contact details.
let lastVisit: { key: string | undefined; index: number; person: number } | undefined

function DirectorySkeleton() {
  return (
    <div className="team-loading" aria-hidden>
      <div className="wait-skeleton" />
      <div>
        {[0, 1, 2, 3, 4].map(i => <div key={i} className="wait-skeleton" />)}
      </div>
    </div>
  )
}

export function TeamSection({ design = 1 }: { design?: number }) {
  const variant = Number.isInteger(design) && design >= 1 && design <= 5 ? design : 1
  const sectionRef = useRef<HTMLElement>(null)
  const nearView = useNearViewport(sectionRef)
  const glass = useGlassActive()
  const [{ index, person }, setSelection] = useState(() => {
    if (lastVisit && lastVisit.key === window.history.state?.key) return lastVisit
    return { index: 0, person: 0 }
  })
  const [directory, setDirectory] = useState<readonly DirectoryPage[] | 'error' | null>(null)
  const group = groups[index]
  const current = index === 0 ? LEADERSHIP : directory && directory !== 'error' ? directory[index] : null

  // A direct Team link can bypass the Events section that usually warms the glass dialog.
  useEffect(() => {
    if (variant === 5 && nearView && glass) void loadGlassDialog().catch(() => {})
  }, [variant, nearView, glass])

  // Start the entrance at the viewport, independently of the early directory download.
  useEffect(() => {
    const section = sectionRef.current
    if (!section || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      section.dataset.teamEntered = ''
      observer.disconnect()
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  // The first render needs only Leadership. Keep the latest choice during a slow import.
  const loadDirectory = nearView || index !== 0
  useEffect(() => {
    if (!loadDirectory) return
    let cancelled = false
    import('@/data/team').then(
      ({ TEAM_SECTIONS }) => { if (!cancelled) setDirectory(TEAM_SECTIONS) },
      () => { if (!cancelled) setDirectory('error') },
    )
    return () => { cancelled = true }
  }, [loadDirectory])

  function select(index: number, person: number) {
    lastVisit = { key: window.history.state?.key, index, person }
    setSelection({ index, person })
  }

  return (
    <section
      id="team"
      ref={sectionRef}
      data-team-design={variant}
      aria-labelledby="team-heading"
      className="nnrg-defer-paint nnrg-section-glass"
    >
      <div className="team-inner">
        <div className="team-mast">
          <h2 id="team-heading">Team Behind the Fest</h2>
          <p>Leadership, faculty and student coordinators. Tap a number to call.</p>
        </div>
        <Tabs
          aria-label="Team groups"
          size="lg"
          deferUntilVisible
          value={group.key}
          onValueChange={(key) => {
            const target = groups.findIndex(s => s.key === key)
            if (target >= 0 && target !== index) select(target, 0)
          }}
          options={options}
        />
        <p aria-live="polite" className="sr-only">
          {current ? `Showing ${group.chip}` : directory !== 'error' && `Loading ${group.chip} coordinators`}
        </p>
        <div aria-busy={!current && directory !== 'error'}>
          {current ? (
            <TeamMotionSpread
              design={variant}
              section={current}
              index={index}
              selected={person}
              onSelect={next => select(index, next)}
            />
          ) : directory === 'error' ? (
            <p role="alert">
              Couldn’t load coordinators.{' '}
              <button type="button" className="underline" onClick={() => window.location.reload()}>
                Reload page
              </button>
            </p>
          ) : <DirectorySkeleton />}
        </div>
      </div>
    </section>
  )
}
