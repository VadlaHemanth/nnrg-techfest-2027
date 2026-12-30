import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { useGlassActive, useHydrated, useMediaQuery } from '@/lib/glassReady'
import { cn } from '@/lib/utils'

const GlassLayer = lazy(() =>
  import('@/components/liquid-glass/glass-layer').then((module) => ({ default: module.GlassLayer })),
)

type GlassTabsModule = typeof import('@/components/liquid-glass/glass-tabs')
let cachedGlassTabs: GlassTabsModule | null = null
let glassTabsPromise: Promise<GlassTabsModule> | null = null

export function loadGlassTabs(): Promise<GlassTabsModule> {
  if (cachedGlassTabs) return Promise.resolve(cachedGlassTabs)
  glassTabsPromise ??= import('@/components/liquid-glass/glass-tabs').then((mod) => {
    cachedGlassTabs = mod
    return mod
  })
  return glassTabsPromise
}

export interface TabOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
  'aria-label'?: string
}

export interface TabsProps<T extends string> {
  options: TabOption<T>[]
  value: T
  onValueChange: (value: T) => void
  'aria-label': string
  size?: 'sm' | 'md' | 'lg'
  deferUntilVisible?: boolean
  className?: string
}

type Cell = { x: number; y: number; width: number; height: number }
type Drag = { id: number; x: number; y: number; from: number; moving: boolean }

function nearest(cells: Cell[], x: number, y: number) {
  let closest = 0
  let distance = Infinity
  cells.forEach((cell, index) => {
    const d = Math.hypot(cell.x + cell.width / 2 - x, cell.y + cell.height / 2 - y)
    if (d < distance) {
      closest = index
      distance = d
    }
  })
  return closest
}

export function Tabs<T extends string>({
  options,
  value,
  onValueChange,
  'aria-label': ariaLabel,
  size = 'lg',
  deferUntilVisible = false,
  className = '',
}: TabsProps<T>) {
  const rail = useRef<HTMLDivElement>(null)
  const indicator = useRef<HTMLSpanElement>(null)
  const cells = useRef<Cell[]>([])
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const hydrated = useHydrated()
  const isWide = useMediaQuery('(min-width: 720px)', true)
  const glass = useGlassActive({ deferUntilVisible, targetRef: rail })
  const [glassTabsMod, setGlassTabsMod] = useState<GlassTabsModule | null>(() => cachedGlassTabs)
  const selected = options.findIndex((option) => option.value === value)
  const singleRowGlass = isWide || options.length <= 3
  const useGlassLensTabs = Boolean(glass && hydrated && singleRowGlass && glassTabsMod)

  useEffect(() => {
    if (!glass || !singleRowGlass || glassTabsMod) return
    let cancelled = false
    loadGlassTabs().then(
      (mod) => {
        if (!cancelled) setGlassTabsMod(mod)
      },
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [glass, singleRowGlass, glassTabsMod])

  // Keep the same native controls mounted when the optical layer becomes ready.
  // A single selection plane can move between rows as well as along a row.
  function place(index: number, dx = 0, dy = 0, lifted = false) {
    const box = cells.current[index]
    const lens = indicator.current
    if (!box || !lens) return
    const nextWidth = `${box.width}px`
    const widthChanged = lens.style.width !== nextWidth
    if (widthChanged) lens.style.width = nextWidth
    const scaleX = lifted ? 1.04 : 1
    const scaleY = lifted ? 1.12 : 1
    lens.style.transform = `translate3d(${box.x + dx}px,${box.y + dy}px,0) scale(${scaleX},${scaleY})`
    if (widthChanged) lens.dispatchEvent(new Event('glass-measure'))
  }

  useLayoutEffect(() => {
    if (useGlassLensTabs) return
    const root = rail.current
    if (!root) return
    const buttons = Array.from(root.querySelectorAll<HTMLElement>('[role=radio]'))
    const measure = () => {
      cells.current = buttons.map((button) => ({
        x: button.offsetLeft,
        y: button.offsetTop,
        width: button.offsetWidth,
        height: button.offsetHeight,
      }))
      if (!drag.current) {
        place(buttons.findIndex((button) => button.getAttribute('aria-checked') === 'true'))
      }
      root.dataset.measured = ''
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    buttons.forEach((button) => observer.observe(button))
    return () => observer.disconnect()
  }, [options.length, useGlassLensTabs])

  useLayoutEffect(() => {
    if (!useGlassLensTabs) place(selected)
  }, [selected, useGlassLensTabs])

  if (useGlassLensTabs && glassTabsMod) {
    const { GlassTabs } = glassTabsMod
    return (
      <div className="tab-rail" ref={rail}>
        <GlassTabs
          aria-label={ariaLabel}
          value={value}
          onValueChange={onValueChange}
          options={options}
          size={size}
          surface="hybrid"
          className={cn('tab-track tab-track-glass', className)}
        />
      </div>
    )
  }

  const choose = (index: number) => {
    place(index)
    if (index !== selected) onValueChange(options[index].value)
    rail.current?.querySelectorAll<HTMLElement>('[role=radio]')[index]?.focus({ preventScroll: true })
  }

  function end(e: PointerEvent<HTMLDivElement>) {
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    drag.current = null
    delete e.currentTarget.dataset.tracking
    if (!g.moving || e.type !== 'pointerup') {
      place(selected)
      return
    }
    suppressClick.current = true
    const from = cells.current[g.from]
    if (!from) {
      place(selected)
      return
    }
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    const to = nearest(cells.current, from.x + from.width / 2 + dx, from.y + from.height / 2 + dy)
    const swipe = to === g.from && Math.abs(dx) > 28
    choose(swipe ? Math.max(0, Math.min(options.length - 1, to + Math.sign(dx))) : to)
  }

  return (
    <div className="tab-rail">
      <div
        ref={rail}
        role="radiogroup"
        aria-label={ariaLabel}
        data-count={options.length}
        data-glass-host={glass ? '' : undefined}
        className={cn('tab-track', className)}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          suppressClick.current = false
          const button = (e.target as Element).closest<HTMLElement>('[data-option]')
          if (!button) return
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            from: Number(button.dataset.option),
            moving: false,
          }
        }}
        onPointerMove={(e) => {
          const g = drag.current
          if (!g || g.id !== e.pointerId) return
          const dx = e.clientX - g.x
          const dy = e.clientY - g.y
          if (!g.moving) {
            if (Math.hypot(dx, dy) < 7) return
            if (Math.abs(dy) > Math.abs(dx)) {
              drag.current = null
              return
            }
            g.moving = true
            e.currentTarget.dataset.tracking = ''
            try {
              e.currentTarget.setPointerCapture(e.pointerId)
            } catch {
              // Fast flicks can deliver pointermove after touchEnd.
            }
          }
          const from = cells.current[g.from]
          const last = cells.current[cells.current.length - 1]
          if (!from || !last) return
          const right = Math.max(...cells.current.map((c) => c.x + c.width))
          place(
            g.from,
            Math.max(4 - from.x, Math.min(dx, right - from.width - from.x)),
            Math.max(4 - from.y, Math.min(dy, last.y - from.y)),
            true,
          )
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) end(e)
        }}
        onClickCapture={(e) => {
          if (suppressClick.current && e.detail) {
            e.preventDefault()
            e.stopPropagation()
            suppressClick.current = false
          }
        }}
      >
        {glass && (
          <Suspense fallback={null}>
            <GlassLayer surface="hybrid" swell={false} backdrop="section" />
          </Suspense>
        )}
        <span
          className="tab-indicator"
          aria-hidden
          ref={indicator}
          data-glass-host={glass ? '' : undefined}
        >
          {glass && (
            <Suspense fallback={null}>
              <GlassLayer material="clear" surface="hybrid" swell={false} pull={false} backdrop="section" />
            </Suspense>
          )}
        </span>
        {options.map((option, index) => (
          <button
            key={option.value}
            type="button"
            disabled={!hydrated}
            role="radio"
            data-option={index}
            aria-checked={index === selected}
            tabIndex={index === selected ? 0 : -1}
            aria-label={option['aria-label']}
            onClick={() => choose(index)}
            onKeyDown={(e) => {
              let next
              const box = cells.current[index]
              switch (e.key) {
                case 'Home':
                  next = 0
                  break
                case 'End':
                  next = options.length - 1
                  break
                case 'ArrowRight':
                  next = (index + 1) % options.length
                  break
                case 'ArrowLeft':
                  next = (index + options.length - 1) % options.length
                  break
                case 'ArrowDown':
                case 'ArrowUp': {
                  const delta = e.key === 'ArrowDown' ? 1 : -1
                  next = nearest(
                    cells.current,
                    box.x + box.width / 2,
                    box.y + box.height / 2 + delta * (box.height + 4),
                  )
                  if (next === index) next = (index + options.length + delta) % options.length
                  break
                }
                default:
                  return
              }
              e.preventDefault()
              choose(next)
            }}
          >
            {option.icon}
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
