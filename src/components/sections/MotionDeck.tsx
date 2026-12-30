import { useRef, type ReactNode } from 'react'
import {
  motion,
  MotionConfig,
  useMotionValue,
  useTransform,
  type PanInfo,
} from 'motion/react'

const CYCLE_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.72,
}

const FALLBACK_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
  mass: 0.7,
}

interface MotionTopCardProps {
  turnDir: number
  onTurn: (delta: number) => void
  children: ReactNode
}

export function MotionTopCard({ turnDir, onTurn, children }: MotionTopCardProps) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-220, 0, 220], [-7, 0, 7])
  const scale = useTransform(x, [-220, 0, 220], [0.97, 1, 0.97])
  const dragged = useRef(false)
  const dragEndAt = useRef(0)

  function handleDragStart() {
    dragged.current = true
  }

  function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    const dx = info.offset.x
    const vx = info.velocity.x
    dragEndAt.current = performance.now()
    const commit = Math.abs(dx) > 58 || (Math.abs(vx) > 360 && Math.abs(dx) > 20)
    if (commit) {
      onTurn(dx < 0 ? 1 : -1)
    }
    requestAnimationFrame(() => {
      dragged.current = false
    })
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.article
        className="event-card"
        style={{ x, rotate, scale, touchAction: 'pan-y pinch-zoom' }}
        initial={
          turnDir
            ? { x: turnDir * 34, rotate: turnDir * 2.4, scale: 0.96, opacity: 0.7 }
            : false
        }
        animate={{ x: 0, rotate: 0, scale: 1, opacity: 1 }}
        transition={CYCLE_SPRING}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.75}
        dragTransition={{ bounceStiffness: 420, bounceDamping: 32 }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragStartCapture={(e) => {
          e.preventDefault()
        }}
        onClickCapture={(e) => {
          if (dragged.current || performance.now() - dragEndAt.current < 150) {
            e.preventDefault()
            e.stopPropagation()
            dragged.current = false
          }
        }}
      >
        {children}
      </motion.article>
    </MotionConfig>
  )
}

interface MotionFallbackCardProps {
  cardId: string
  index: number
  zIndex: number
  children: ReactNode
}

export function MotionFallbackCard({
  cardId,
  index,
  zIndex,
  children,
}: MotionFallbackCardProps) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.li
        data-deck-card={cardId}
        style={{ zIndex }}
        initial={{
          y: -36,
          scale: 0.94,
          rotate: index % 2 ? 1.2 : -1.2,
        }}
        whileInView={{ y: 0, scale: 1, rotate: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={FALLBACK_SPRING}
      >
        {children}
      </motion.li>
    </MotionConfig>
  )
}
