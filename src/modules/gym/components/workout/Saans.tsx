import { useState } from 'react'
import { BREATH_MS, breathPhase, cycleOffset } from '../../../../core/breath.ts'
import { Ring } from '../../../../ui/components/Ring.tsx'
import { formatClock } from '../../hooks.ts'
import { READY_MS, saansLabel } from './rest.ts'
import styles from './Saans.module.css'

/** Ring diameters: the calm rest's hero ring, and the compact one beside an open logger. */
const SAANS_SIZE = { hero: 140, compact: 96 } as const

/**
 * "Saans", the rest ring (ADR-028): it breathes in for 4 s and out for 6 s around a big
 * countdown, beats like a heart through the last 3 seconds and turns gold in overtime. Remount
 * it (key) for each new rest: the breath starts from `sinceStart` at mount.
 */
export function Saans({
  remaining,
  total,
  sinceStart,
  size = 'hero',
}: {
  remaining: number
  /** The rest's full length, for the ring. */
  total: number
  /** Milliseconds since this rest began: keeps the breath in step after a reload. */
  sinceStart: number
  /** "hero" while the rest has the screen; "compact" beside an open logger. */
  size?: keyof typeof SAANS_SIZE
}) {
  const phase = breathPhase(sinceStart, remaining)
  // The CSS breath starts where the maths says it is (a negative delay), once per mount: changing
  // it later would make the animation jump.
  const [delay] = useState(() => `${String(-cycleOffset(sinceStart))}ms`)
  const over = phase === 'over'
  const ready = !over && remaining <= READY_MS
  return (
    <div
      className={`${styles.saans} ${styles[size]} ${styles[phase] ?? ''} ${ready ? styles.ready : ''}`}
      style={
        { '--breath': `${String(BREATH_MS)}ms`, '--breath-delay': delay } as Record<string, string>
      }
    >
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.breathe} aria-hidden="true">
        <div className={styles.pulse}>
          <Ring
            value={over ? 1 : remaining / total}
            size={SAANS_SIZE[size]}
            stroke={size === 'hero' ? 8 : 6}
            color={over ? 'var(--gold)' : 'var(--accent)'}
            track="var(--surface-4)"
          />
        </div>
      </div>
      <div className={styles.centre} role="timer" aria-live="off">
        <span className="visually-hidden">Rest </span>
        <span className={`${styles.clock} num`}>
          {over ? '+' : ''}
          {formatClock(Math.abs(remaining))}
        </span>
        <span className={styles.label}>{saansLabel(remaining)}</span>
      </div>
    </div>
  )
}
