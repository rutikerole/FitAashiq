import styles from './Bursts.module.css'

const HEART = 'M12 20.5 4.6 13.3a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.6Z'

// Fixed, hand-placed hearts: the same burst every time (no randomness in render). They leave the
// top edge of "Set done" and skate outwards along it (dx), lifting at most 6 px (rise < 0) or
// dipping onto the button (rise > 0). Even where the stepper row sits 12 px above the button
// (short phones hide the barbell while resting), they stay below it, so they never cover the
// plate label or anything higher (ADR-028). Drawn light, so they show on the pink button.
const HEARTS = [
  { dx: -150, rise: -4, size: 13, delay: 40, rot: -26, tone: 'soft' },
  { dx: -114, rise: 10, size: 17, delay: 0, rot: -16, tone: 'light' },
  { dx: -78, rise: -6, size: 14, delay: 90, rot: -10, tone: 'soft' },
  { dx: -42, rise: 20, size: 19, delay: 20, rot: -6, tone: 'light' },
  { dx: -8, rise: 6, size: 15, delay: 130, rot: 4, tone: 'soft' },
  { dx: 30, rise: 24, size: 20, delay: 10, rot: 8, tone: 'light' },
  { dx: 68, rise: -6, size: 14, delay: 70, rot: 14, tone: 'soft' },
  { dx: 106, rise: 12, size: 17, delay: 50, rot: 20, tone: 'light' },
  { dx: 146, rise: -4, size: 13, delay: 110, rot: 28, tone: 'soft' },
] as const

/**
 * Hearts bursting from the top edge of "Set done" (ADR-028). Pure decoration: aria-hidden, never
 * takes a tap, and remounted (key) for each logged set. Hidden under reduced motion.
 */
export function HeartBurst({ n }: { n: number }) {
  return (
    <span className={styles.hearts} aria-hidden="true" data-burst={n}>
      {HEARTS.map((h) => (
        <svg
          key={`${String(h.dx)}:${String(h.rise)}`}
          className={`${styles.heart} ${styles[h.tone] ?? ''}`}
          width={h.size}
          height={h.size}
          viewBox="0 0 24 24"
          focusable="false"
          style={
            {
              '--dx': `${String(h.dx)}px`,
              '--rise': `${String(h.rise)}px`,
              '--rot': `${String(h.rot)}deg`,
              animationDelay: `${String(h.delay)}ms`,
            } as Record<string, string>
          }
        >
          <path d={HEART} />
        </svg>
      ))}
    </span>
  )
}

const RAYS = Array.from({ length: 10 }, (_, i) => (i * 360) / 10)

/**
 * "Naya tu jeeta": the set just logged beat the same set last time. It pops on the button that
 * logged it (the bottom row of the set panel) and its sparks fan out sideways along that row, so
 * it covers neither the list, the plate label nor the rest line. Screen readers hear it with the
 * rest announcement instead.
 *
 * `above`: that button now logs another exercise (a superset's partner, with no rest between, or
 * the next exercise). Then the pill pops just above the dock, over the list, and never covers
 * "Set done" or the logger that names the exercise it will log (device pass 83).
 */
export function NayaTu({ gain, above = false }: { gain: string; above?: boolean }) {
  return (
    <div
      className={`${styles.nayaTu} ${above ? styles.above : ''}`}
      data-place={above ? 'above' : 'button'}
      aria-hidden="true"
    >
      <span className={styles.rays}>
        {RAYS.map((deg) => (
          <span
            key={deg}
            className={styles.ray}
            style={{ '--deg': `${String(deg)}deg` } as Record<string, string>}
          />
        ))}
      </span>
      <span className={styles.chip}>
        <svg width={16} height={16} viewBox="0 0 24 24" focusable="false">
          <path d={HEART} />
        </svg>
        <span className={styles.title}>Naya tu jeeta</span>
        <span className={`${styles.gain} num`}>{gain}</span>
      </span>
    </div>
  )
}
