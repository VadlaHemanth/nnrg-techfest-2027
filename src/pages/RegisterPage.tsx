import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowUpRight, CheckCircle2, Circle, Plus, SkipForward, Trash2 } from 'lucide-react'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
import { DEPARTMENT_BY_ID } from '@/data/departments'
import { EVENTS, getEventById, posterUrl } from '@/data/events'
import {
  addToQueue,
  clearQueue,
  markCurrentDoneAndNext,
  removeFromQueue,
  setQueueIndex,
  skipCurrentAndNext,
  startQueue,
  toggleQueueDone,
  useQueue,
} from '@/state/queue'
import { useSaved } from '@/state/saved'
import { cn } from '@/lib/utils'

export function RegisterPage() {
  const [searchParams] = useSearchParams()
  const { ids: savedIds } = useSaved()
  const queue = useQueue()
  const [pickerTab, setPickerTab] = useState<'all' | 'saved'>(
    searchParams.get('mode') === 'saved' || savedIds.length > 0 ? 'saved' : 'all',
  )

  useEffect(() => {
    if (searchParams.get('mode') === 'saved' && savedIds.length > 0 && queue.ids.length === 0) {
      startQueue(savedIds)
    }
  }, [searchParams, savedIds, queue.ids.length])

  const pickerEvents =
    pickerTab === 'saved'
      ? savedIds.map((id) => getEventById(id)).filter((e): e is NonNullable<typeof e> => Boolean(e))
      : EVENTS

  const currentEvent = queue.ids.length > 0 ? getEventById(queue.ids[queue.index]) : undefined
  const doneCount = queue.done.length

  return (
    <div className="nnrg-gallery-bg flex min-h-screen flex-col pt-[76px]">
      <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#A6192E] uppercase dark:text-[#FF8C9A]">
            Guided registration
          </p>
          <h1 className="mt-2 text-[clamp(32px,4.5vw,52px)] leading-[1.06] font-bold tracking-[-0.025em] text-[#171417] dark:text-[#F8F3F5]">
            Register One Event at a Time
          </h1>
          <p className="mt-2.5 text-base leading-relaxed text-[#625960] dark:text-[#C7B7BE]">
            Opening a form is not confirmation. Faculty verify your UTR; the coordinator confirms on
            WhatsApp. We store only event IDs in this queue — never personal or payment data.
          </p>
        </div>

        {/* Guided Queue Workspace */}
        {queue.ids.length > 0 && (
          <section
            aria-label="Active registration queue"
            className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]"
          >
            {/* Active event card */}
            {currentEvent && (
              <div className="nnrg-glass-panel rounded-[28px] p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex rounded-full bg-[#F7E9EC] px-3 py-1 text-xs font-semibold text-[#450D20] dark:bg-[#A6192E]/30 dark:text-[#FFD6DC]">
                    Queue item {queue.index + 1} of {queue.ids.length}
                  </span>
                  <span className="text-xs font-medium text-[#625960] tabular-nums dark:text-[#C7B7BE]">
                    {doneCount} / {queue.ids.length} marked finished
                  </span>
                </div>

                <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="aspect-video w-full shrink-0 overflow-hidden rounded-2xl bg-[#1a0d14] sm:w-52">
                    <img
                      src={posterUrl(currentEvent.poster, 400)}
                      alt={`${currentEvent.name} poster`}
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-[#A6192E] uppercase dark:text-[#FF8C9A]">
                      {DEPARTMENT_BY_ID[currentEvent.dept].fullName}
                    </p>
                    <h2 className="mt-1 text-2xl font-bold text-[#171417] dark:text-[#F8F3F5]">
                      {currentEvent.name}
                    </h2>
                    {(currentEvent.fee || currentEvent.team || currentEvent.date) && (
                      <p className="mt-1 text-sm text-[#625960] dark:text-[#C7B7BE]">
                        {[currentEvent.fee, currentEvent.team, currentEvent.date]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <Button
                    asChild
                    size="lg"
                    tone="cherry"
                    icon={<ArrowUpRight className="size-4" />}
                    iconPosition="end"
                  >
                    <a
                      href={currentEvent.registerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open registration form
                    </a>
                  </Button>
                  <Button size="lg" onClick={markCurrentDoneAndNext}>
                    I&apos;ve finished this form → Next
                  </Button>
                  <Button
                    size="lg"
                    onClick={skipCurrentAndNext}
                    icon={<SkipForward className="size-4" />}
                  >
                    Skip
                  </Button>
                </div>
              </div>
            )}

            {/* Editable progress list */}
            <aside className="nnrg-glass-panel rounded-[28px] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#171417] dark:text-[#F8F3F5]">Your Queue</h2>
                <button
                  type="button"
                  onClick={clearQueue}
                  className="cursor-pointer text-xs font-medium text-[#625960] hover:text-[#A6192E] dark:text-[#C7B7BE] dark:hover:text-[#FF8C9A]"
                >
                  Clear queue
                </button>
              </div>
              <ul className="mt-3 space-y-2">
                {queue.ids.map((id, i) => {
                  const ev = getEventById(id)
                  if (!ev) return null
                  const isCurrent = i === queue.index
                  const isDone = queue.done.includes(id)
                  const isSkipped = queue.skipped.includes(id)
                  return (
                    <li
                      key={id}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-sm',
                        isCurrent
                          ? 'border-[#A6192E]/50 bg-[#F7E9EC]/65 dark:border-[#FF5367]/50 dark:bg-[#A6192E]/25'
                          : 'border-[#E5DDDF] bg-[#FAF8F5] dark:border-white/12 dark:bg-white/[0.05]',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setQueueIndex(i)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        {isDone ? (
                          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-[#4caf50]" />
                        ) : (
                          <Circle aria-hidden="true" className="size-4 shrink-0 text-[#625960] dark:text-[#C7B7BE]" />
                        )}
                        <span className="truncate font-medium text-[#171417] dark:text-[#F8F3F5]">
                          {ev.name}
                        </span>
                        {isSkipped && !isDone && (
                          <span className="shrink-0 text-[11px] font-medium text-[#625960] dark:text-[#C7B7BE]">
                            (skipped)
                          </span>
                        )}
                      </button>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleQueueDone(id)}
                          aria-label={isDone ? `Mark ${ev.name} not done` : `Mark ${ev.name} done`}
                          className="cursor-pointer rounded-full px-2 py-1 text-[11px] font-semibold text-[#450D20] hover:bg-white dark:text-[#FFD6DC] dark:hover:bg-white/12"
                        >
                          {isDone ? 'Undo' : 'Done'}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromQueue(id)}
                          aria-label={`Remove ${ev.name} from queue`}
                          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-[#625960] hover:bg-white hover:text-[#A6192E] dark:text-[#C7B7BE] dark:hover:bg-white/12 dark:hover:text-[#FF8C9A]"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </aside>
          </section>
        )}

        {/* Event Picker */}
        <section aria-label="Pick events to register" className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="nnrg-glass-band inline-flex rounded-full p-1">
              <Tabs
                aria-label="Event picker source"
                size="lg"
                surface="hybrid"
                value={pickerTab}
                onValueChange={setPickerTab}
                options={[
                  { value: 'all', label: `All Events (${EVENTS.length})` },
                  { value: 'saved', label: `Saved (${savedIds.length})` },
                ]}
              />
            </div>
            {pickerTab === 'saved' && savedIds.length > 0 && (
              <Button size="lg" tone="cherry" onClick={() => startQueue(savedIds)}>
                Load all saved into queue
              </Button>
            )}
          </div>

          {pickerEvents.length === 0 ? (
            <div className="nnrg-glass-panel mt-6 rounded-3xl p-8 text-center">
              <p className="text-sm text-[#625960] dark:text-[#C7B7BE]">
                No saved events yet. Browse All Events to pick events or add them to your queue.
              </p>
              <div className="mt-4">
                <Button asChild size="lg">
                  <Link to="/#departments">Go to All Events</Link>
                </Button>
              </div>
            </div>
          ) : (
            <ul className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {pickerEvents.map((ev) => {
                const inQueue = queue.ids.includes(ev.id)
                return (
                  <li
                    key={ev.id}
                    className="nnrg-glass-panel flex flex-col justify-between gap-3 rounded-2xl p-4"
                  >
                    <div>
                      <p className="text-[11px] font-semibold tracking-wider text-[#A6192E] uppercase dark:text-[#FF8C9A]">
                        {DEPARTMENT_BY_ID[ev.dept].fullName}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-[#171417] dark:text-[#F8F3F5]">
                        {ev.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={ev.registerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-full bg-[#A6192E] px-3 text-xs font-semibold text-white hover:bg-[#8e1427]"
                      >
                        Open Form
                        <ArrowUpRight aria-hidden="true" className="size-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => (inQueue ? removeFromQueue(ev.id) : addToQueue(ev.id))}
                        className={cn(
                          'inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border px-3 text-xs font-semibold',
                          inQueue
                            ? 'border-[#A6192E]/40 bg-[#F7E9EC] text-[#450D20] dark:border-[#FF5367]/45 dark:bg-[#A6192E]/30 dark:text-[#FFD6DC]'
                            : 'border-[#E5DDDF] bg-[#FAF8F5] text-[#171417] hover:border-[#A6192E]/35 dark:border-white/16 dark:bg-white/10 dark:text-[#F8F3F5] dark:hover:border-white/30',
                        )}
                      >
                        {inQueue ? (
                          'In Queue'
                        ) : (
                          <>
                            <Plus aria-hidden="true" className="size-3.5" />
                            Queue
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}
