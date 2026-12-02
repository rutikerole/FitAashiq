import type { Ref } from 'react'
import { Icon } from '../../../../ui/components/Icon.tsx'
import { LiquidHeart } from './LiquidHeart.tsx'
import type { History } from './useHistory.ts'
import styles from './RishtaMeter.module.css'

/**
 * Home's Rishta card (ADR-027): the heart fills towards the next level; tapping it shows exactly
 * how the pyaar adds up. Below, the way into Yaadein.
 */
export function RishtaMeter({
  history,
  onOpen,
  buttonRef,
}: {
  history: History | undefined
  onOpen: () => void
  buttonRef?: Ref<HTMLButtonElement>
}) {
  if (!history)
    return (
      <div className={`${styles.card} ${styles.loading}`} aria-busy="true">
        <span className="visually-hidden">Loading your Rishta</span>
      </div>
    )
  const { rishta: r, badges } = history
  const levels = r.reachedAt.length
  const top = r.next === null
  const got = badges.filter((b) => b.unlockedAt !== null).length
  const next = r.next
    ? `${(r.toNext ?? 0).toLocaleString('en-IN')} pyaar to ${r.next.name}`
    : 'Saat janam ka saath'
  return (
    <section className={`${styles.card} ${top ? styles.top : ''}`} aria-labelledby="rishta-title">
      <button ref={buttonRef} type="button" className={styles.meter} onClick={onOpen}>
        <LiquidHeart fill={r.progress} level={r.level} gold={top} size={84} />
        <span className={styles.text}>
          <span className={styles.kicker}>
            Rishta ·{' '}
            <span aria-hidden="true">
              {r.level}/{levels}
            </span>
            <span className="visually-hidden">
              level {r.level} of {levels}
            </span>
          </span>
          <span id="rishta-title" className={styles.name}>
            {r.name}
          </span>
          <span className={styles.pips} aria-hidden="true">
            {Array.from({ length: levels }, (_, i) => (
              <span
                key={i}
                className={
                  i + 1 < r.level ? styles.pipOn : i + 1 === r.level ? styles.pipNow : styles.pip
                }
              />
            ))}
          </span>
          <span className={styles.next}>
            <span className="num">{next}</span>
            <span className="visually-hidden">
              . {r.points.toLocaleString('en-IN')} pyaar so far. Show how it adds up.
            </span>
          </span>
        </span>
        <span className={styles.chev} aria-hidden="true">
          <Icon name="next" size={20} />
        </span>
      </button>
      <a className={styles.yaadein} href="#/yaadein">
        <span className={styles.spark} aria-hidden="true">
          <Icon name="sparkle" size={18} />
        </span>
        <span className={styles.yLabel}>Yaadein</span>
        <span className={`${styles.yCount} num`}>
          {got}
          <span className={styles.ySlash}>/{badges.length}</span>
          <span className="visually-hidden"> badges</span>
        </span>
        <span className={styles.chev} aria-hidden="true">
          <Icon name="next" size={18} />
        </span>
      </a>
    </section>
  )
}
