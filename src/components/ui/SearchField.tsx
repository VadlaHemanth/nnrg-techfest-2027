import { useId, useMemo, useState, type ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import {
  GlassSearch,
  type GlassSearchItem,
  type GlassSearchLayer,
} from '@/components/liquid-glass/glass-search'
import { useFxMode } from '@/lib/fx'
import { cn } from '@/lib/utils'

export interface SearchFieldItem {
  value: string
  label: string
  description?: string
  keywords?: string[]
  icon?: ReactNode
}

export interface SearchFieldLayer {
  value: string
  label: string
  icon?: ReactNode
  items: SearchFieldItem[]
}

export interface SearchFieldProps {
  label: string
  placeholder?: string
  layers: SearchFieldLayer[]
  initialQuery?: string
  onQueryChange?: (query: string) => void
  onAction: (item: SearchFieldItem, layerValue: string) => void
  empty?: ReactNode
  className?: string
  /** Increment to reset GlassSearch's internal uncontrolled state */
  resetKey?: number
}

export function SearchField({
  label,
  placeholder = 'Search events or departments…',
  layers,
  initialQuery = '',
  onQueryChange,
  onAction,
  empty = 'No matching events found',
  className = '',
  resetKey = 0,
}: SearchFieldProps) {
  const fx = useFxMode()
  const inputId = useId()
  const [nativeQ, setNativeQ] = useState(initialQuery)

  const glassLayers: GlassSearchLayer[] = useMemo(
    () =>
      layers.map((layer) => ({
        value: layer.value,
        label: layer.label,
        icon: layer.icon,
        items: layer.items.map<GlassSearchItem>((it) => ({
          value: it.value,
          label: it.label,
          description: it.description,
          keywords: it.keywords,
          icon: it.icon,
        })),
      })),
    [layers],
  )

  const filteredNative = useMemo(() => {
    const q = nativeQ.trim().toLowerCase()
    if (!q) return []
    const hits: Array<{ layer: string; item: SearchFieldItem }> = []
    for (const layer of layers) {
      for (const item of layer.items) {
        const hay = [item.label, item.description ?? '', ...(item.keywords ?? [])]
          .join(' ')
          .toLowerCase()
        if (hay.includes(q)) hits.push({ layer: layer.value, item })
      }
    }
    return hits.slice(0, 12)
  }, [nativeQ, layers])

  if (fx === 'full') {
    return (
      <div className={cn('relative z-20', className)}>
        <GlassSearch
          key={resetKey}
          label={label}
          placeholder={placeholder}
          layers={glassLayers}
          empty={empty}
          onQueryChange={onQueryChange}
          onAction={(item, layer) => {
            onAction(
              {
                value: item.value,
                label: item.label,
                description: item.description,
                keywords: item.keywords,
              },
              layer.value,
            )
          }}
          className="w-full"
        />
      </div>
    )
  }

  return (
    <div className={cn('relative z-20', className)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div className="relative flex h-12 items-center rounded-full border border-[#E5DDDF] bg-white px-4 shadow-xs">
        <Search aria-hidden="true" className="mr-2.5 size-4 shrink-0 text-[#625960]" />
        <input
          id={inputId}
          type="search"
          value={nativeQ}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(e) => {
            const val = e.target.value
            setNativeQ(val)
            onQueryChange?.(val)
          }}
          className="w-full bg-transparent text-sm text-[#171417] placeholder:text-[#625960] focus:outline-none"
        />
        {nativeQ && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setNativeQ('')
              onQueryChange?.('')
            }}
            className="ml-2 inline-flex size-8 items-center justify-center rounded-full text-[#625960] hover:bg-[#F7E9EC] hover:text-[#450D20]"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {nativeQ.trim().length > 0 && (
        <div
          role="listbox"
          aria-label={`${label} results`}
          className="absolute inset-x-0 top-14 max-h-80 overflow-y-auto rounded-2xl border border-[#E5DDDF] bg-white p-1.5 shadow-lg"
        >
          {filteredNative.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-[#625960]">{empty}</p>
          ) : (
            filteredNative.map(({ layer, item }) => (
              <button
                key={`${layer}-${item.value}`}
                type="button"
                role="option"
                aria-selected="false"
                onClick={() => onAction(item, layer)}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-[#F7E9EC]"
              >
                <span className="font-medium text-[#171417]">{item.label}</span>
                {item.description && (
                  <span className="truncate text-xs text-[#625960]">{item.description}</span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
