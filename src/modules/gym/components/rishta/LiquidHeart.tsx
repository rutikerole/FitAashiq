import type { CSSProperties } from 'react'
import { shownFill, SURFACE, waterline } from './heartFill.ts'
import styles from './LiquidHeart.module.css'

// One heart, drawn in a 100 × 92 box; its body runs from y = 4 to y = 88.
const HEART =
  'M50 88C50 88 4 62 4 31C4 15 15 4 29 4C38 4 45 9 50 17C55 9 62 4 71 4C85 4 96 15 96 31C96 62 50 88 50 88Z'
/** Seconds per beat, by level: the heart beats faster as the rishta deepens. */
const BEAT_SECONDS = [1.7, 1.5, 1.35, 1.2, 1.05, 0.92, 0.8] as const

const scaled = (k: number) => HEART.replace(/\d+(\.\d+)?/g, (n) => String(Number(n) * k))

/**
 * A heart that fills like liquid (ADR-027). Decorative: whoever shows it says the same thing
 * in words. Only transform and opacity animate, on HTML layers the compositor can move alone.
 */
export function LiquidHeart({
  fill,
  level,
  size = 96,
  gold = false,
  label,
  calm = false,
}: {
  /** Progress to the next level, 0..1. Shown as area, never below MIN_FILL. */
  fill: number
  level: number
  size?: number
  gold?: boolean
  /** Shown in the middle (the level number). */
  label?: string
  /** A slow, sleepy wave (Home and the sheet); the ceremony keeps its lively one. */
  calm?: boolean
}) {
  const k = size / 100
  const f = shownFill(fill)
  // Full: lift the waves clear of the lobes, so no trough shows at the top.
  const top = (f >= 1 ? -8 : waterline(f) - SURFACE) * k
  const style = {
    width: `${String(size)}px`,
    height: `${String(92 * k)}px`,
    '--beat': `${String(BEAT_SECONDS[Math.min(6, Math.max(0, level - 1))] ?? 1.7)}s`,
    '--top': `${String(top)}px`,
    '--bottom': `${String(92 * k)}px`,
  } as CSSProperties
  return (
    <span
      className={`${styles.heart} ${gold ? styles.gold : ''} ${f > 0.6 ? styles.full : ''} ${calm ? styles.calm : ''}`}
      style={style}
      aria-hidden="true"
    >
      <span className={styles.glow} />
      <span className={styles.beat}>
        <span className={styles.vessel} style={{ clipPath: `path('${scaled(k)}')` }}>
          <span className={styles.liquid}>
            <Wave className={styles.back} />
            <Wave className={styles.front} />
          </span>
          <span className={styles.depth} />
          <span className={styles.shine} />
        </span>
        <svg className={styles.outline} viewBox="0 0 100 92" focusable="false">
          <path d={HEART} />
        </svg>
        {label ? <span className={styles.label}>{label}</span> : null}
      </span>
    </span>
  )
}

/** Two widths of wave: sliding it by half its width loops seamlessly. */
function Wave({ className = '' }: { className?: string }) {
  return (
    <span className={`${styles.wave} ${className}`}>
      <svg viewBox="0 0 200 100" preserveAspectRatio="none" focusable="false">
        <path d="M0 6Q12.5 0 25 6T50 6T75 6T100 6T125 6T150 6T175 6T200 6V100H0Z" />
      </svg>
    </span>
  )
}
