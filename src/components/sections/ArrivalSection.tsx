import { useEffect, useRef, useState } from 'react'
import { ExternalLink, MapPin, Navigation } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { buildDirectionsUrl, SITE } from '@/data/site'

export function ArrivalSection() {
  const mapHostRef = useRef<HTMLDivElement>(null)
  const [mapState, setMapState] = useState<'idle' | 'loading' | 'ready'>('idle')
  const [locStatus, setLocStatus] = useState<string | null>(null)
  const [locBusy, setLocBusy] = useState(false)

  useEffect(() => {
    if (mapState !== 'idle') return
    const el = mapHostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setMapState('loading')
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMapState('loading')
          io.disconnect()
        }
      },
      { rootMargin: '420px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [mapState])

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
      className="nnrg-section-glass scroll-mt-[var(--header-h)] border-t border-[#E5DDDF] px-4 py-20 sm:px-6 md:py-24 lg:px-8 dark:border-white/10"
    >
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14">
        <div className="nnrg-glass-panel min-w-0 rounded-[28px] p-3.5 sm:p-5">
          <div
            ref={mapHostRef}
            aria-busy={mapState !== 'ready'}
            className="relative aspect-[16/10] min-h-[280px] w-full overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--muted)]"
          >
            {mapState !== 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm font-medium text-[var(--muted-foreground)]">
                <MapPin aria-hidden className="size-7 text-crimson dark:text-ruby-fx" />
                Loading campus map…
              </div>
            )}
            {mapState !== 'idle' && (
              <iframe
                src={SITE.mapsEmbedUrl}
                title="Google Map — NNRG campus"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                onLoad={() => setMapState('ready')}
                className="nnrg-map-frame absolute inset-0 h-full w-full border-0"
                style={{ visibility: mapState === 'ready' ? 'visible' : 'hidden' }}
              />
            )}
          </div>
        </div>

        {/* Verified address & directions actions */}
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-crimson uppercase dark:text-[#FF7A73]">
            Arrival
          </p>
          <h2
            id="arrive-heading"
            className="mt-2 text-[clamp(30px,4vw,46px)] leading-[1.08] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]"
          >
            Find the campus
          </h2>

          <address className="mt-4 flex items-start gap-3 text-base leading-relaxed text-[#423A40] not-italic dark:text-[#DFD1D7]">
            <MapPin aria-hidden="true" className="mt-1 size-5 shrink-0 text-crimson dark:text-ruby-fx" />
            <span>{SITE.addressFull}</span>
          </address>
          <p className="mt-2 pl-8 text-xs text-[#625960] dark:text-[#C7B7BE]">
            Address source:{' '}
            <a
              href={SITE.addressSource}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-crimson dark:hover:text-[#FF7A73]"
            >
              nnrg.edu.in
            </a>
            . Arriving at the pin shows directions only; event confirmation comes from faculty
            verification and your WhatsApp coordinator.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Button
              plain={mapState === 'idle'}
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
              plain={mapState === 'idle'}
              size="lg"
              onClick={handleUseLocation}
              disabled={locBusy}
              icon={<Navigation className="size-4" />}
            >
              {locBusy ? 'Checking location…' : 'Use my location'}
            </Button>
          </div>

          {locStatus && (
            <p role="status" className="mt-3 text-sm text-cherry dark:text-[#FFD6D4]">
              {locStatus}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
