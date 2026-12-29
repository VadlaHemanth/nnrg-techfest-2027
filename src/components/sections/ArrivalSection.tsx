import { useEffect, useRef, useState } from 'react'
import { ExternalLink, MapPin, Navigation } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { buildDirectionsUrl, SITE } from '@/data/site'
import { useMotionEnabled } from '@/state/motion'

export function ArrivalSection() {
  const motionOn = useMotionEnabled()
  const svgRef = useRef<SVGSVGElement>(null)
  const [seen, setSeen] = useState(false)
  const drawn = !motionOn || seen
  const [locStatus, setLocStatus] = useState<string | null>(null)
  const [locBusy, setLocBusy] = useState(false)

  useEffect(() => {
    if (!motionOn || seen) return
    const el = svgRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [motionOn, seen])

  const handleUseLocation = () => {
    if (!('geolocation' in navigator)) {
      setLocStatus('Location access is not available in this browser. Use Open in Google Maps.')
      return
    }
    setLocBusy(true)
    setLocStatus(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocBusy(false)
        const url = buildDirectionsUrl(pos.coords.latitude, pos.coords.longitude)
        window.open(url, '_blank', 'noopener,noreferrer')
        setLocStatus('Opened directions in Google Maps. Your coordinates were not saved.')
      },
      () => {
        setLocBusy(false)
        setLocStatus('Location permission was denied. You can still use Open in Google Maps.')
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  return (
    <section
      id="arrive"
      aria-labelledby="arrive-heading"
      className="nnrg-defer-paint nnrg-section-glass border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
        {/* Quiet frosted glass schematic route line toward NNRG campus pin */}
        <div className="nnrg-glass-panel rounded-[28px] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#625960] dark:text-[#C7B7BE]">
            <span>Hyderabad → Narapally → Chowdariguda</span>
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 ring-1 ring-[#E5DDDF] dark:bg-white/10 dark:text-[#F0E3E8] dark:ring-white/15">
              Schematic — not to scale
            </span>
          </div>

          <svg
            ref={svgRef}
            viewBox="0 0 560 220"
            className="mt-4 h-auto w-full"
            role="img"
            aria-label="Schematic route diagram leading to NNRG Integrated Campus pin"
          >
            {/* Faint background grid */}
            <path
              d="M40 190h480M40 110h480M40 30h480"
              stroke="currentColor"
              className="text-[#E5DDDF] dark:text-white/12"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            {/* Origin dot */}
            <circle cx="56" cy="176" r="7" fill="currentColor" className="text-[#625960] dark:text-[#C7B7BE]" />
            <text
              x="56"
              y="204"
              textAnchor="middle"
              fill="currentColor"
              className="fill-[#625960] dark:fill-[#C7B7BE]"
              fontSize="12"
              fontFamily="Inter, sans-serif"
            >
              Hyderabad
            </text>

            {/* Animated route path */}
            <path
              d="M56 176 C 145 172, 175 110, 265 112 S 390 132, 476 74"
              fill="none"
              stroke="currentColor"
              className="text-[#A6192E] dark:text-[#FF5367]"
              strokeWidth="3.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={drawn ? 0 : 1}
              style={{
                transition: motionOn
                  ? 'stroke-dashoffset 1100ms cubic-bezier(0.23, 1, 0.32, 1)'
                  : 'none',
              }}
            />

            {/* Intermediate milestone */}
            <circle
              cx="265"
              cy="112"
              r="5"
              fill="currentColor"
              className="fill-[#FAF8F5] stroke-[#450D20] dark:fill-[#1A0E14] dark:stroke-[#FF8C9A]"
              strokeWidth="2.5"
            />
            <text
              x="265"
              y="140"
              textAnchor="middle"
              fill="currentColor"
              className="fill-[#423A40] dark:fill-[#E8DCE1]"
              fontSize="12"
              fontFamily="Inter, sans-serif"
            >
              Narapally / Korremula X
            </text>

            {/* Campus pin */}
            <g transform="translate(476, 74)">
              <circle cx="0" cy="0" r="18" className="fill-[#F7E9EC] dark:fill-[#FF5367]/25" />
              <circle cx="0" cy="0" r="8" className="fill-[#A6192E] dark:fill-[#FF5367]" />
              <circle cx="0" cy="0" r="3" fill="#FFFFFF" />
            </g>
            <text
              x="476"
              y="42"
              textAnchor="middle"
              fill="currentColor"
              className="fill-[#171417] dark:fill-[#F8F3F5]"
              fontWeight="700"
              fontSize="13"
              fontFamily="Inter, sans-serif"
            >
              NNRG Campus
            </text>
          </svg>
        </div>

        {/* Verified address & directions actions */}
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
            Arrival
          </p>
          <h2
            id="arrive-heading"
            className="mt-2 text-[clamp(30px,4vw,46px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]"
          >
            Find the campus
          </h2>

          <address className="mt-4 flex items-start gap-3 text-base leading-relaxed text-[#423A40] not-italic dark:text-[#DFD1D7]">
            <MapPin aria-hidden="true" className="mt-1 size-5 shrink-0 text-[#A6192E] dark:text-[#FF5367]" />
            <span>{SITE.addressFull}</span>
          </address>
          <p className="mt-2 pl-8 text-xs text-[#625960] dark:text-[#C7B7BE]">
            Address source:{' '}
            <a
              href={SITE.addressSource}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#A6192E] dark:hover:text-[#FF8C9A]"
            >
              nnrg.edu.in
            </a>
            . Arriving at the pin shows directions only; event confirmation comes from faculty
            verification and your WhatsApp coordinator.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Button
              asChild
              size="lg"
              tone="cherry"
              icon={<ExternalLink className="size-4" />}
              iconPosition="end"
            >
              <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer">
                Open in Google Maps
              </a>
            </Button>
            <Button
              size="lg"
              onClick={handleUseLocation}
              disabled={locBusy}
              icon={<Navigation className="size-4" />}
            >
              {locBusy ? 'Checking location…' : 'Use my location'}
            </Button>
          </div>

          {locStatus && (
            <p role="status" className="mt-3 text-sm text-[#450D20] dark:text-[#FFD6DC]">
              {locStatus}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
