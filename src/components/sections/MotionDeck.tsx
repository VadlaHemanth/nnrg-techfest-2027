import type { ReactNode } from 'react'
import { motion, MotionConfig } from 'motion/react'

const FALLBACK_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
  mass: 0.7,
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
