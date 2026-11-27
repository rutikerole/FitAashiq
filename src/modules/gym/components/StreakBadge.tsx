import type { StreakState } from '../../../core/stats/streak.ts'
import { Icon } from '../../../ui/components/Icon.tsx'
import styles from './StreakBadge.module.css'

/** "Dil ki lau": weeks in a row. Gold from 6 weeks; a grey ember when last week was missed. */
export function StreakBadge({ streak }: { streak: StreakState }) {
  const tier = streak.current === 0 ? 'ember' : streak.current >= 6 ? 'gold' : 'flame'
  return (
    <div
      className={`${styles.badge} ${styles[tier]}`}
      role="img"
      aria-label={`Streak: ${String(streak.current)} ${streak.current === 1 ? 'week' : 'weeks'}. Best ${String(streak.best)}.`}
    >
      <span className={styles.icon}>
        <Icon name="flame" size={22} />
      </span>
      <span className={`${styles.n} num`}>{streak.current}</span>
      <span className={styles.unit}>wk</span>
    </div>
  )
}
