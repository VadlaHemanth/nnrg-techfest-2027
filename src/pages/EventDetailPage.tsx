import { useRef } from 'react'
import { EventPoster } from '@/components/ui/EventPoster'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Bookmark, Calendar, IndianRupee, MapPin, Users } from 'lucide-react'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogCloseButton } from '@/components/ui/Dialog'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import { EVENT_DETAILS_FALLBACK_NOTE, getEventById } from '@/data/events'
import { SITE } from '@/data/site'
import { startRegisterRedirect } from '@/state/registerRedirect'
import { toggleSavedEvent, useSaved } from '@/state/saved'
import { notifyBookmark } from '@/state/toast'
import { cn } from '@/lib/utils'

interface EventDetailContentProps {
  eventId: string | undefined
  inModal?: boolean
}

function EventDetailBody({ eventId, inModal = false }: EventDetailContentProps) {
  const { ids: savedIds } = useSaved()
  const ev = getEventById(eventId)

  if (!ev) {
    return (
      <div className="py-6 text-center">
        <h2 className="text-xl font-bold text-[#171417] dark:text-[#F8F3F5]">Event not found</h2>
        <p className="mt-2 text-sm text-[#625960] dark:text-[#C7B7BE]">
          That event link does not match any of the 31 NNRG Tech Fest 2027 events.
        </p>
        <div className="mt-5 flex justify-center">
          <Button asChild size="lg" tone="cherry">
            <Link to="/#departments">Browse All Events</Link>
          </Button>
        </div>
      </div>
    )
  }

  const dept = DEPARTMENT_BY_ID[ev.dept]
  const isSaved = savedIds.includes(ev.id)

  return (
    <div
      className={cn(
        'flex flex-col gap-5',
        !inModal && 'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10',
      )}
    >
      {/* Full-bleed exact 16:9 event poster — zero black bars */}
      <div className="aspect-video w-full overflow-hidden rounded-2xl bg-[#1a0d14] ring-1 ring-[#E5DDDF] dark:ring-white/15">
        <EventPoster event={ev} eager />
      </div>

      <div className="flex flex-col justify-between gap-5">
        <div>
          <Link
            to={`/departments/${dept.id}`}
            className="inline-flex items-center rounded-full bg-[#F7E9EC] px-3 py-1 text-xs font-semibold text-[#450D20] hover:bg-[#efd8de] dark:bg-[#A6192E]/30 dark:text-[#FFD6DC] dark:hover:bg-[#A6192E]/45"
          >
            {dept.fullName}
          </Link>

          {!inModal && (
            <h1 className="mt-3 text-[clamp(30px,4vw,46px)] leading-[1.08] font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">
              {ev.name}
            </h1>
          )}

          {/* Verified event facts */}
          {(ev.fee || ev.team || ev.date || ev.venue) && (
            <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ev.fee && (
                <div className="rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5 dark:border-white/14 dark:bg-white/[0.06]">
                  <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#625960] dark:text-[#C7B7BE]">
                    <IndianRupee aria-hidden="true" className="size-3.5 shrink-0 text-[#A6192E] dark:text-[#FF8C9A]" />
                    <span>Fee</span>
                  </dt>
                  <dd className="mt-0.5 pl-5 text-sm font-semibold text-[#171417] dark:text-[#F8F3F5]">
                    {ev.fee}
                  </dd>
                </div>
              )}
              {ev.team && (
                <div className="rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5 dark:border-white/14 dark:bg-white/[0.06]">
                  <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#625960] dark:text-[#C7B7BE]">
                    <Users aria-hidden="true" className="size-3.5 shrink-0 text-[#A6192E] dark:text-[#FF8C9A]" />
                    <span>Team Size</span>
                  </dt>
                  <dd className="mt-0.5 pl-5 text-sm font-semibold text-[#171417] dark:text-[#F8F3F5]">
                    {ev.team}
                  </dd>
                </div>
              )}
              {ev.date && (
                <div className="rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5 dark:border-white/14 dark:bg-white/[0.06]">
                  <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#625960] dark:text-[#C7B7BE]">
                    <Calendar aria-hidden="true" className="size-3.5 shrink-0 text-[#A6192E] dark:text-[#FF8C9A]" />
                    <span>Date</span>
                  </dt>
                  <dd className="mt-0.5 pl-5 text-sm font-semibold text-[#171417] dark:text-[#F8F3F5]">
                    {ev.date}
                  </dd>
                </div>
              )}
              {ev.venue && (
                <div className="rounded-2xl border border-[#E5DDDF] bg-white px-3.5 py-2.5 dark:border-white/14 dark:bg-white/[0.06]">
                  <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[#625960] dark:text-[#C7B7BE]">
                    <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-[#A6192E] dark:text-[#FF8C9A]" />
                    <span>Venue</span>
                  </dt>
                  <dd className="mt-0.5 pl-5 text-sm font-semibold text-[#171417] dark:text-[#F8F3F5]">
                    {ev.venue}
                  </dd>
                </div>
              )}
            </dl>
          )}

          <p className="mt-4 text-sm leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
            {ev.fee || ev.team || ev.date || ev.venue
              ? `Details sourced from the official ${dept.name} registration page. Verify latest rules and payment instructions before submitting.`
              : EVENT_DETAILS_FALLBACK_NOTE}
          </p>

          <div className="mt-4 rounded-2xl border border-[#E5DDDF] bg-white/80 p-4 dark:border-white/12 dark:bg-white/[0.05]">
            <h3 className="text-xs font-semibold tracking-wider text-[#450D20] uppercase dark:text-[#FF8C9A]">
              How registration works
            </h3>
            <ol className="mt-2 space-y-1.5 text-sm text-[#625960] dark:text-[#C7B7BE]">
              {SITE.howToRegister.steps.map((s) => (
                <li key={s.num}>
                  <strong className="font-semibold text-[#171417] dark:text-[#F8F3F5]">
                    {s.title}:
                  </strong>{' '}
                  {s.body}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            plain={inModal}
            size="lg"
            tone="cherry"
            className="flex-1"
          >
            <a
              href={ev.registerUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                e.preventDefault()
                startRegisterRedirect(ev, e.currentTarget)
              }}
            >
              Open Registration Form
            </a>
          </Button>
          <Button
            plain={inModal}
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
  const closing = useRef(false)

  const handleClose = () => {
    if (closing.current) return
    closing.current = true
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
      footer={<DialogCloseButton onClick={handleClose}>Back to events</DialogCloseButton>}
      className="max-w-2xl"
    >
      <EventDetailBody eventId={eventId} inModal />
    </Dialog>
  )
}

export function EventDetailPage() {
  const { eventId } = useParams()

  return (
    <div className="nnrg-gallery-bg flex min-h-screen flex-col pt-[76px]">
      <main id="main" className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <Button asChild size="md" icon={<ArrowLeft className="size-4" />}>
          <Link to="/#departments">Back to Events</Link>
        </Button>

        <div className="nnrg-glass-panel mt-8 rounded-[28px] p-5 sm:p-8">
          <EventDetailBody eventId={eventId} />
        </div>
      </main>
      <Footer />
    </div>
  )
}
