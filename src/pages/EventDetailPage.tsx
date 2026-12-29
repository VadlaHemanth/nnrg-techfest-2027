import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, ArrowUpRight, Bookmark, Calendar, IndianRupee, MapPin, Users } from 'lucide-react'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogCloseButton } from '@/components/ui/Dialog'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import { EVENT_DETAILS_FALLBACK_NOTE, getEventById, posterUrl } from '@/data/events'
import { SITE } from '@/data/site'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

interface EventDetailContentProps {
  eventId: string | undefined
  onClose?: () => void
  inModal?: boolean
}

function EventDetailBody({ eventId, onClose, inModal = false }: EventDetailContentProps) {
  const { ids: savedIds } = useSaved()
  const ev = getEventById(eventId)

  if (!ev) {
    return (
      <div className="py-6 text-center">
        <h2 className="text-xl font-bold text-[#171417]">Event not found</h2>
        <p className="mt-2 text-sm text-[#625960]">
          That event link does not match any of the 31 NNRG Tech Fest 2027 events.
        </p>
        <div className="mt-5 flex justify-center">
          <Button asChild size="lg" tone="cherry">
            <Link to="/events">Browse All Events</Link>
          </Button>
        </div>
      </div>
    )
  }

  const dept = DEPARTMENT_BY_ID[ev.dept]
  const isSaved = savedIds.includes(ev.id)

  return (
    <div className={cn('flex flex-col gap-5', !inModal && 'lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-10')}>
      <div className="overflow-hidden rounded-2xl bg-[#110E12]">
        <img
          src={posterUrl(ev.poster, 720)}
          alt={`${ev.name}, ${dept.fullName} poster`}
          className={cn(
            'mx-auto w-full object-contain',
            inModal ? 'max-h-[280px]' : 'max-h-[540px]',
          )}
        />
      </div>

      <div className="flex flex-col justify-between gap-5">
        <div>
          <Link
            to={`/departments/${dept.id}`}
            onClick={onClose}
            className="inline-flex items-center rounded-full bg-[#F7E9EC] px-3 py-1 text-xs font-semibold text-[#450D20] hover:bg-[#efd8de]"
          >
            {dept.fullName}
          </Link>

          {!inModal && (
            <h1 className="mt-3 text-[clamp(30px,4vw,46px)] leading-[1.08] font-bold tracking-tight text-[#171417]">
              {ev.name}
            </h1>
          )}

          {/* Verified event facts */}
          <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ev.fee && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5">
                <IndianRupee aria-hidden="true" className="size-4 shrink-0 text-[#A6192E]" />
                <div>
                  <dt className="text-[11px] font-medium text-[#625960]">Fee</dt>
                  <dd className="text-sm font-semibold text-[#171417]">{ev.fee}</dd>
                </div>
              </div>
            )}
            {ev.team && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5">
                <Users aria-hidden="true" className="size-4 shrink-0 text-[#A6192E]" />
                <div>
                  <dt className="text-[11px] font-medium text-[#625960]">Team Size</dt>
                  <dd className="text-sm font-semibold text-[#171417]">{ev.team}</dd>
                </div>
              </div>
            )}
            {ev.date && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5">
                <Calendar aria-hidden="true" className="size-4 shrink-0 text-[#A6192E]" />
                <div>
                  <dt className="text-[11px] font-medium text-[#625960]">Date</dt>
                  <dd className="text-sm font-semibold text-[#171417]">{ev.date}</dd>
                </div>
              </div>
            )}
            {ev.venue && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5">
                <MapPin aria-hidden="true" className="size-4 shrink-0 text-[#A6192E]" />
                <div>
                  <dt className="text-[11px] font-medium text-[#625960]">Venue</dt>
                  <dd className="text-sm font-semibold text-[#171417]">{ev.venue}</dd>
                </div>
              </div>
            )}
          </dl>

          <p className="mt-4 text-sm leading-relaxed text-[#625960]">
            {ev.fee || ev.team || ev.date || ev.venue
              ? `Details sourced from the official ${dept.name} registration page. Verify latest rules and payment instructions before submitting.`
              : EVENT_DETAILS_FALLBACK_NOTE}
          </p>

          <div className="mt-4 rounded-2xl border border-[#E5DDDF] bg-white/80 p-4">
            <h3 className="text-xs font-semibold tracking-wider text-[#450D20] uppercase">
              How registration works
            </h3>
            <ol className="mt-2 space-y-1.5 text-sm text-[#625960]">
              {SITE.howToRegister.steps.map((s) => (
                <li key={s.num}>
                  <strong className="font-semibold text-[#171417]">{s.title}:</strong> {s.body}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            size="lg"
            tone="cherry"
            icon={<ArrowUpRight className="size-4" />}
            iconPosition="end"
            className="flex-1"
          >
            <a href={ev.registerUrl} target="_blank" rel="noopener noreferrer">
              Open Registration Form
            </a>
          </Button>
          <Button
            size="lg"
            onClick={() => {
              const saved = toggleSavedEvent(ev.id)
              notifyBookmark(ev.name, saved, ev.id)
            }}
            aria-pressed={isSaved}
            icon={<Bookmark className={cn('size-4', isSaved && 'fill-current')} />}
          >
            {isSaved ? 'Saved' : 'Save'}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function EventDetailModal() {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const ev = getEventById(eventId)

  const handleClose = () => {
    navigate(-1)
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) handleClose()
      }}
      title={ev ? ev.name : 'Event Details'}
      description={ev ? DEPARTMENT_BY_ID[ev.dept].fullName : undefined}
      footer={
        <>
          <DialogCloseButton onClick={handleClose}>Back to events</DialogCloseButton>
        </>
      }
      className="max-w-2xl"
    >
      <EventDetailBody eventId={eventId} inModal onClose={handleClose} />
    </Dialog>
  )
}

export function EventDetailPage() {
  const { eventId } = useParams()

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] pt-[76px]">
      <main id="main" className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <Link
          to="/events"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E5DDDF] bg-white px-4 text-sm font-medium text-[#171417] hover:border-[#A6192E]/40"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to All Events
        </Link>

        <div className="mt-8 rounded-[28px] border border-[#E5DDDF] bg-white/92 p-5 shadow-xs sm:p-8">
          <EventDetailBody eventId={eventId} />
        </div>
      </main>
      <Footer />
    </div>
  )
}
