import styles from './Bursts.module.css'

const HEART = 'M12 20.5 4.6 13.3a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.6Z'

// Fixed, hand-placed hearts: the same burst every time (no randomness in render). They leave the
// top edge of "Set done" and skate outwards along it (dx), lifting at most 18 px (rise < 0) or
// dipping onto the button (rise > 0): the burst stays below the stepper row, so it never covers the
// plate label above the button or anything higher (ADR-028). The ones that land on the pink button
// are drawn light, so they still show.
const HEARTS = [
  { dx: -150, rise: -14, size: 14, delay: 40, rot: -26, tone: 'soft' },
  { dx: -112, rise: -18, size: 18, delay: 0, rot: -16, tone: 'pink' },
  { dx: -74, rise: 16, size: 13, delay: 90, rot: -10, tone: 'light' },
  { dx: -40, rise: -10, size: 20, delay: 20, rot: -6, tone: 'pink' },
  { dx: -6, rise: 22, size: 16, delay: 130, rot: 4, tone: 'light' },
  { dx: 34, rise: -12, size: 22, delay: 10, rot: 8, tone: 'pink' },
  { dx: 70, rise: 14, size: 14, delay: 70, rot: 14, tone: 'light' },
  { dx: 108, rise: -16, size: 18, delay: 50, rot: 20, tone: 'soft' },
  { dx: 148, rise: -12, size: 13, delay: 110, rot: 28, tone: 'pink' },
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
 */
export function NayaTu({ gain }: { gain: string }) {
  return (
    <div className={styles.nayaTu} aria-hidden="true">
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
