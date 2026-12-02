import { useState } from 'react'
import { BREATH_MS, breathPhase, cycleOffset, type Breath } from '../../../../core/breath.ts'
import { Ring } from '../../../../ui/components/Ring.tsx'
import { formatClock } from '../../hooks.ts'
import styles from './Saans.module.css'

const LABEL: Record<Breath, string> = {
  inhale: 'Saans lo',
  exhale: 'Chhodo',
  beat: 'Taiyaar?',
  over: 'Chalo!',
}

export const SAANS_SIZE = 96

/**
 * "Saans", the rest ring (ADR-028): it breathes in for 4 s and out for 6 s around a big
 * countdown, beats like a heart through the last 3 seconds and turns gold in overtime. Remount
 * it (key) for each new rest: the breath starts from `sinceStart` at mount.
 */
export function Saans({
  remaining,
  total,
  sinceStart,
}: {
  remaining: number
  /** The rest's full length, for the ring. */
  total: number
  /** Milliseconds since this rest began: keeps the breath in step after a reload. */
  sinceStart: number
}) {
  const phase = breathPhase(sinceStart, remaining)
  // The CSS breath starts where the maths says it is (a negative delay), once per mount: changing
  // it later would make the animation jump.
  const [delay] = useState(() => `${String(-cycleOffset(sinceStart))}ms`)
  const over = phase === 'over'
  return (
    <div
      className={`${styles.saans} ${styles[phase] ?? ''}`}
      style={
        { '--breath': `${String(BREATH_MS)}ms`, '--breath-delay': delay } as Record<string, string>
      }
    >
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.breathe} aria-hidden="true">
        <div className={styles.pulse}>
          <Ring
            value={over ? 1 : remaining / total}
            size={SAANS_SIZE}
            stroke={6}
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
        <span className={styles.label}>{LABEL[phase]}</span>
      </div>
    </div>
  )
}
