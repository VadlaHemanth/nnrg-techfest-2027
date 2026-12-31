import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from 'react'

export type TeamDepartmentTabItem = {
  key: string
  label: string
}

type TeamDepartmentTabsProps = {
  items: readonly TeamDepartmentTabItem[]
  selectedIndex: number
  onActivate: (index: number) => void
  tabIdPrefix: string
  panelId: string
  ariaLabel: string
}

function canSmoothScroll(): boolean {
  if (typeof window === 'undefined') return false
  if (document.documentElement.classList.contains('motion-off')) return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function TeamDepartmentTabs({
  items,
  selectedIndex,
  onActivate,
  tabIdPrefix,
  panelId,
  ariaLabel,
}: TeamDepartmentTabsProps) {
  const railRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const placeIndicator = useCallback(() => {
    const track = trackRef.current
    const indicator = indicatorRef.current
    const active = tabRefs.current[selectedIndex]
    if (!track || !indicator || !active) return
    const trackRect = track.getBoundingClientRect()
    const tabRect = active.getBoundingClientRect()
    indicator.style.width = `${tabRect.width}px`
    indicator.style.transform = `translate3d(${tabRect.left - trackRect.left}px, 0, 0)`
  }, [selectedIndex])

  useLayoutEffect(() => {
    placeIndicator()
  }, [placeIndicator])

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      indicatorRef.current?.setAttribute('data-ready', 'true')
    })
    return () => window.cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => placeIndicator())
    observer.observe(track)
    for (const tab of tabRefs.current) {
      if (tab) observer.observe(tab)
    }
    return () => observer.disconnect()
  }, [placeIndicator, items.length])

  const revealTabInRail = (tab: HTMLButtonElement) => {
    const rail = railRef.current
    if (!rail) return
    const railRect = rail.getBoundingClientRect()
    const tabRect = tab.getBoundingClientRect()
    const inset = 12
    let delta = 0
    if (tabRect.left < railRect.left + inset) {
      delta = tabRect.left - (railRect.left + inset)
    } else if (tabRect.right > railRect.right - inset) {
      delta = tabRect.right - (railRect.right - inset)
    }
    if (delta !== 0) {
      rail.scrollTo({
        left: rail.scrollLeft + delta,
        behavior: canSmoothScroll() ? 'smooth' : 'auto',
      })
    }
  }

  const moveFocus = (targetIndex: number) => {
    const total = items.length
    if (total === 0) return
    const wrapped = ((targetIndex % total) + total) % total
    const tab = tabRefs.current[wrapped]
    if (!tab) return
    tab.focus({ preventScroll: true })
    revealTabInRail(tab)
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      moveFocus(currentIndex + 1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveFocus(currentIndex - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      moveFocus(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      moveFocus(items.length - 1)
    }
  }

  return (
    <div ref={railRef} className="nnrg-team-tabs">
      <div
        ref={trackRef}
        role="tablist"
        aria-label={ariaLabel}
        aria-orientation="horizontal"
        className="nnrg-team-tabs-track"
      >
        <span
          ref={indicatorRef}
          aria-hidden="true"
          className="nnrg-team-tabs-indicator"
          data-ready="false"
        />
        {items.map((item, i) => {
          const selected = i === selectedIndex
          return (
            <button
              key={item.key}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`${tabIdPrefix}-${item.key}`}
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              className="nnrg-team-tab"
              data-team-tab={item.key}
              onClick={() => onActivate(i)}
              onKeyDown={(event) => handleTabKeyDown(event, i)}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
