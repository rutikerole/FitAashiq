import styles from './Bursts.module.css'

const HEART = 'M12 20.5 4.6 13.3a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.6Z'

// Fixed, hand-placed hearts: the same burst every time (no randomness in render).
const HEARTS = [
  { dx: -96, rise: 104, size: 16, delay: 0, rot: -22, soft: false },
  { dx: -58, rise: 150, size: 22, delay: 40, rot: -12, soft: true },
  { dx: -24, rise: 96, size: 14, delay: 110, rot: 8, soft: false },
  { dx: 8, rise: 176, size: 26, delay: 10, rot: 4, soft: false },
  { dx: 44, rise: 124, size: 18, delay: 70, rot: 14, soft: true },
  { dx: 82, rise: 100, size: 15, delay: 140, rot: 22, soft: false },
  { dx: 110, rise: 140, size: 12, delay: 60, rot: 30, soft: true },
  { dx: -120, rise: 128, size: 12, delay: 90, rot: -30, soft: false },
  { dx: -6, rise: 214, size: 16, delay: 180, rot: -6, soft: true },
] as const

/**
 * Hearts rising from "Set done" (ADR-028). Pure decoration: aria-hidden, never takes a tap, and
 * remounted (key) for each logged set. Hidden under reduced motion.
 */
export function HeartBurst({ n }: { n: number }) {
  return (
    <span className={styles.hearts} aria-hidden="true" data-burst={n}>
      {HEARTS.map((h) => (
        <svg
          key={`${String(h.dx)}:${String(h.rise)}`}
          className={`${styles.heart} ${h.soft ? styles.soft : ''}`}
          width={h.size}
          height={h.size}
          viewBox="0 0 24 24"
          focusable="false"
          style={
            {
              '--dx': `${String(h.dx)}px`,
              '--rise': `${String(-h.rise)}px`,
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
 * "Naya tu jeeta": the set just logged beat the same set last time. A pink pop above the set
 * panel; the screen reader hears it with the rest announcement instead.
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
