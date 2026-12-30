import { useEffect, useRef, useState } from 'react'
import { ExternalLink, MapPin, Navigation } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Tabs, type TabOption } from '@/components/ui/Tabs'
import { buildDirectionsUrl, SITE } from '@/data/site'

type MapSpotId = 'campus' | 'gate'

const MAP_SPOTS: Record<
  MapSpotId,
  {
    title: string
    subtitle: string
    embedUrl: string
    mapsUrl: string
  }
> = {
  campus: {
    title: 'NNRG Integrated Campus — Chowdariguda',
    subtitle: 'Integrated Campus, Chowdariguda (Vill), Ghatkesar, Hyderabad',
    embedUrl:
      'https://maps.google.com/maps?q=Nalla+Narasimha+Reddy+Group+of+Institutions,+Chowdariguda,+Hyderabad&t=&z=16&ie=UTF8&iwloc=&output=embed',
    mapsUrl: SITE.mapsUrl,
  },
  gate: {
    title: 'NNRG Main Gate — Korremula X Road',
    subtitle: "Korremula 'X' Road, Via Narapally, Hyderabad — 500088",
    embedUrl:
      'https://maps.google.com/maps?q=Korremula+X+Road,+Narapally,+Hyderabad,+Telangana+500088&t=&z=16&ie=UTF8&iwloc=&output=embed',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Korremula+X+Road+Narapally+Hyderabad+500088',
  },
}

const SPOT_OPTIONS: TabOption<MapSpotId>[] = [
  {
    value: 'campus',
    label: 'Integrated Campus',
    'aria-label': 'NNRG Integrated Campus — Chowdariguda',
  },
  {
    value: 'gate',
    label: 'Main Gate',
    'aria-label': 'NNRG Main Gate — Korremula X Road',
  },
]

export function ArrivalSection() {
  const mapHostRef = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState<MapSpotId>('campus')
  const [shouldLoadMap, setShouldLoadMap] = useState(false)
  const [locStatus, setLocStatus] = useState<string | null>(null)
  const [locBusy, setLocBusy] = useState(false)
  const activeSpot = MAP_SPOTS[spot]

  useEffect(() => {
    if (shouldLoadMap) return
    const el = mapHostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoadMap(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoadMap(true)
          io.disconnect()
        }
      },
      { rootMargin: '420px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [shouldLoadMap])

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
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14">
        {/* Lazy-loaded, theme-matched embedded Google Map inside rounded Liquid Glass frame */}
        <div
          ref={mapHostRef}
          className="nnrg-glass-panel flex flex-col gap-3 rounded-[28px] p-3.5 sm:p-5"
        >
          <div className="flex flex-col gap-1.5">
            <Tabs
              aria-label="Choose NNRG campus map pin"
              value={spot}
              options={SPOT_OPTIONS}
              onValueChange={setSpot}
              size="sm"
              deferUntilVisible
            />
            <p className="px-1 text-xs font-medium text-[#625960] dark:text-[#C7B7BE]">
              {activeSpot.title}
            </p>
          </div>

          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] border border-[#E5DDDF] bg-[#f4eff1] dark:border-white/14 dark:bg-[#140c11]">
            {shouldLoadMap ? (
              <iframe
                key={spot}
                src={activeSpot.embedUrl}
                title={`Google Map — ${activeSpot.title}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="nnrg-map-frame h-full w-full border-0"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-[#625960] dark:text-[#C7B7BE]">
                <MapPin aria-hidden="true" className="size-5 text-[#A6192E] dark:text-[#FF5367]" />
                <span>{activeSpot.subtitle}</span>
              </div>
            )}
          </div>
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
              <a href={activeSpot.mapsUrl} target="_blank" rel="noopener noreferrer">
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
