import { AnimatePresence, motion, MotionConfig } from 'motion/react'

export interface AboutChapterContent {
  id: string
  indexLabel: string
  label: string
  heading: string
  body: string
  detail: string
}

const EASE = [0.22, 1, 0.36, 1] as const

export function AboutChapterMotion({ chapter }: { chapter: AboutChapterContent }) {
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={chapter.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
          transition={{ duration: 0.2, ease: EASE }}
        >
          <motion.div
            initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.34, delay: 0.02, ease: EASE }}
            className="flex items-center gap-3"
          >
            <span className="inline-flex items-center rounded-full bg-[#A6192E]/12 px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-[#A6192E] uppercase tabular-nums dark:bg-[#FF5367]/18 dark:text-[#FFD6DC]">
              {chapter.indexLabel} · {chapter.label}
            </span>
            <span aria-hidden="true" className="h-px flex-1 bg-[#450D20]/15 dark:bg-white/14" />
          </motion.div>

          <motion.h3
            initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.38, delay: 0.05, ease: EASE }}
            className="mt-4 text-[clamp(22px,2.4vw,30px)] leading-[1.15] font-bold tracking-[-0.02em] text-[#171417] dark:text-[#F8F3F5]"
          >
            {chapter.heading}
          </motion.h3>

          <motion.p
            initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.4, delay: 0.1, ease: EASE }}
            className="mt-3.5 text-base leading-relaxed text-[#2D262B] dark:text-[#EDE2E7]"
          >
            {chapter.body}
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.4, delay: 0.16, ease: EASE }}
            className="mt-3 text-[15px] leading-relaxed text-[#524950] dark:text-[#D2C1C8]"
          >
            {chapter.detail}
          </motion.p>
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  )
}
