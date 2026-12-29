import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowRight, ArrowUpRight, BookmarkX, Trash2 } from 'lucide-react'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogCloseButton } from '@/components/ui/Dialog'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import { getEventById, posterUrl } from '@/data/events'
import { getQueueState, startQueue } from '@/state/queue'
import { clearAllSaved, removeSavedEvent, restoreSavedIds, useSaved } from '@/state/saved'
import { showToast } from '@/state/toast'

export function SavedPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { ids, storageAvailable } = useSaved()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const events = ids.map((id) => getEventById(id)).filter((e): e is NonNullable<typeof e> => Boolean(e))

  const handleRemove = (id: string, name: string) => {
    const prev = [...ids]
    removeSavedEvent(id)
    showToast({
      title: `Removed ${name}`,
      description: 'Removed from your Saved list.',
      undoLabel: 'Undo',
      onUndo: () => restoreSavedIds(prev),
    })
  }

  const handleClearConfirmed = () => {
    const prev = clearAllSaved()
    setConfirmOpen(false)
    showToast({
      title: 'Cleared saved events',
      description: `${prev.length} events removed.`,
      undoLabel: 'Undo',
      onUndo: () => restoreSavedIds(prev),
    })
  }

  const handleStartSavedQueue = () => {
    const current = getQueueState()
    if (ids.length !== current.ids.length || ids.some(id => !current.ids.includes(id))) startQueue(ids)
    navigate('/register?mode=saved')
  }

  return (
    <div className="nnrg-gallery-bg flex min-h-screen flex-col pt-[76px]">
      <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
              Shortlist
            </p>
            <h1 className="mt-2 text-[clamp(32px,4.5vw,52px)] leading-[1.06] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]">
              Saved Events
            </h1>
            <p className="mt-2 text-base text-[#625960] dark:text-[#C7B7BE]">
              Stored in this browser profile so you can return anytime and register one event at a
              time.
            </p>
          </div>

          {events.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="lg"
                tone="cherry"
                onClick={handleStartSavedQueue}
                icon={<ArrowRight className="size-4" />}
                iconPosition="end"
              >
                Register Saved ({events.length})
              </Button>
              <Button
                size="lg"
                onClick={() => setConfirmOpen(true)}
                icon={<Trash2 className="size-4" />}
              >
                Clear all
              </Button>
            </div>
          )}
        </div>

        {!storageAvailable && (
          <div
            role="status"
            className="mt-6 rounded-2xl border border-[#A6192E]/25 bg-[#F7E9EC] px-4 py-3 text-sm text-[#450D20] dark:border-[#FF5367]/35 dark:bg-[#A6192E]/25 dark:text-[#FFD6DC]"
          >
            Browser storage is unavailable in this session. Saved events will stay only until this
            tab closes.
          </div>
        )}

        {events.length === 0 ? (
          <div className="nnrg-glass-panel mt-10 rounded-[28px] p-10 text-center">
            <h2 className="text-xl font-bold text-[#171417] dark:text-[#F8F3F5]">
              No saved events yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#625960] dark:text-[#C7B7BE]">
              Tap the bookmark button on any department card or catalogue listing to keep your
              shortlist here.
            </p>
            <div className="mt-6 flex justify-center">
              <Button
                asChild
                size="lg"
                tone="cherry"
                icon={<ArrowRight className="size-4" />}
                iconPosition="end"
              >
                <Link to="/#departments">Browse All 31 Events</Link>
              </Button>
            </div>
          </div>
        ) : (
          <ul className="mt-8 space-y-4">
            {events.map((ev) => {
              const dept = DEPARTMENT_BY_ID[ev.dept]
              return (
                <li
                  key={ev.id}
                  className="nnrg-glass-panel flex flex-col gap-4 rounded-[24px] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <Link
                      to={`/events/${ev.id}`}
                      state={{ background: location }}
                      className="block aspect-video w-24 shrink-0 overflow-hidden rounded-xl bg-[#1a0d14] sm:w-36"
                    >
                      <img
                        src={`/media/posters/${ev.id}.webp`} onError={e => { if (e.currentTarget.src.includes("/media/posters/")) e.currentTarget.src = posterUrl(ev.poster, 800) }}
                        alt={`${ev.name} poster`}
                        className="h-full w-full object-cover object-center"
                        loading="lazy"
                      />
                    </Link>
                    <div className="min-w-0">
                      <span className="inline-flex rounded-full bg-[#F7E9EC] px-2.5 py-0.5 text-xs font-semibold text-[#450D20] dark:bg-[#A6192E]/28 dark:text-[#FFD6DC]">
                        {dept.fullName}
                      </span>
                      <h2 className="mt-1 text-base font-bold sm:text-lg text-[#171417] dark:text-[#F8F3F5]">
                        <Link
                          to={`/events/${ev.id}`}
                          state={{ background: location }}
                          className="hover:text-[#A6192E] dark:hover:text-[#FF8C9A]"
                        >
                          {ev.name}
                        </Link>
                      </h2>
                      {(ev.fee || ev.team || ev.date) && (
                        <p className="mt-0.5 text-xs text-[#625960] dark:text-[#C7B7BE]">
                          {[ev.fee, ev.team, ev.date].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <a
                      href={ev.registerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full bg-[#A6192E] px-4 text-sm font-semibold text-white hover:bg-[#8e1427]"
                    >
                      Register
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemove(ev.id, ev.name)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E5DDDF] bg-[#FAF8F5] px-4 text-sm font-medium text-[#171417] hover:border-[#A6192E]/40 hover:text-[#A6192E] dark:border-white/16 dark:bg-white/10 dark:text-[#F8F3F5] dark:hover:border-[#FF5367]/45 dark:hover:text-[#FF8C9A]"
                    >
                      <BookmarkX aria-hidden="true" className="size-4" />
                      Remove
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </main>

      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        alert
        title="Clear all saved events?"
        description="This removes every bookmarked event from this browser profile. You can undo right after."
        footer={
          <>
            <DialogCloseButton onClick={() => setConfirmOpen(false)}>Cancel</DialogCloseButton>
            <DialogCloseButton variant="solid" onClick={handleClearConfirmed}>
              Clear All
            </DialogCloseButton>
          </>
        }
      />

      <Footer />
    </div>
  )
}
