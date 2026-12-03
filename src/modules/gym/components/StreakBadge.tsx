import type { StreakState } from '../../../core/stats/streak.ts'
import { Icon } from '../../../ui/components/Icon.tsx'
import styles from './StreakBadge.module.css'

/**
 * "Dil ki lau": weeks in a row. Gold from 6 weeks. At 0 it opens on the best run instead of a
 * zero ("Best 12 hafte", no flame); with no kept week ever, there is nothing to show.
 */
export function StreakBadge({ streak }: { streak: StreakState }) {
  const label = `Streak: ${String(streak.current)} ${streak.current === 1 ? 'week' : 'weeks'}. Best ${String(streak.best)}.`
  if (streak.current === 0) {
    if (streak.best === 0) return null
    return (
      <div className={`${styles.badge} ${styles.best}`} role="img" aria-label={label}>
        <span className={styles.unit}>Best</span>
        <span className={`${styles.n} num`}>{streak.best}</span>
        <span className={styles.unit}>{streak.best === 1 ? 'hafta' : 'hafte'}</span>
      </div>
    )
  }
  return (
    <div
      className={`${styles.badge} ${streak.current >= 6 ? styles.gold : styles.flame}`}
      role="img"
      aria-label={label}
    >
      <span className={styles.icon}>
        <Icon name="flame" size={22} />
      </span>
      <span className={`${styles.n} num`}>{streak.current}</span>
      <span className={styles.unit}>wk</span>
    </div>
  )
}
