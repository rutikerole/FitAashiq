import { navigate } from '../../../app/router.ts'
import type { Badge } from '../../../core/engine/yaadein.ts'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Header, Screen } from '../../../ui/components/Layout.tsx'
import { Emblem } from '../components/rishta/Emblem.tsx'
import { useHistory } from '../components/rishta/useHistory.ts'
import { useStats } from '../hooks.ts'
import { CountUp } from '../components/progress/CountUp.tsx'
import styles from './Yaadein.module.css'

const whole = (v: number) => String(Math.round(v))

const date = (t: number) =>
  new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const ratio = (b: Badge) => (b.progress ? b.progress.have / b.progress.need : 0)

/**
 * Yaadein (ADR-027): every badge the history has earned, newest first, then the ones still to
 * come, closest first. Derived on every visit, never stored.
 */
export function Yaadein() {
  const history = useHistory(useStats()?.done)
  const back = () => {
    navigate('/')
  }
  if (history === undefined)
    return (
      <Screen label="Yaadein">
        <Header title="Yaadein" onBack={back} />
        <div className={styles.loading} aria-busy="true">
          <span className="visually-hidden">Loading your badges</span>
        </div>
      </Screen>
    )

  const all = history.badges
  const got = all
    .filter((b) => b.unlockedAt !== null)
    .sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0))
  const left = all.filter((b) => b.unlockedAt === null).sort((a, b) => ratio(b) - ratio(a))
  const line =
    got.length === 0
      ? 'Har yaad ek workout se shuru hoti hai. Pehli wali bas ek date door hai.'
      : got.length === all.length
        ? 'Saari yaadein tumhari. Ab bas saath jeete raho.'
        : 'Har badge ek kahaani hai. Aur kahaaniyan abhi baaki hain.'

  return (
    <Screen label="Yaadein">
      <Header title="Yaadein" onBack={back} />
      <section className={styles.hero} aria-label="Badges earned" data-earned={got.length > 0}>
        <p className={styles.count}>
          <span className="num" aria-hidden="true">
            <CountUp id="yaadein-won" value={got.length} format={whole} speak={false} />
          </span>
          <span className={styles.of} aria-hidden="true">
            /{all.length}
          </span>
          <span className="visually-hidden">
            {got.length} of {all.length}
          </span>
        </p>
        <p className={styles.countLabel}>yaadein ab tak</p>
        <p className={styles.line}>{line}</p>
        <div className={styles.bar} aria-hidden="true">
          <span style={{ transform: `scaleX(${String(got.length / all.length)})` }} />
        </div>
        {got.length > 0 ? (
          <a className={styles.saalLink} href="#/saal">
            Saal bhar ka ishq dekho
            <Icon name="next" size={16} />
          </a>
        ) : null}
      </section>

      {got.length > 0 ? (
        <section className={styles.section} aria-labelledby="yaadein-got">
          <h2 id="yaadein-got" className={styles.h2}>
            Mil gayi
          </h2>
          <ul className={styles.grid}>
            {got.map((b, i) => (
              <BadgeCard key={b.id} badge={b} index={i} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="yaadein-left">
        <h2 id="yaadein-left" className={styles.h2}>
          Abhi baaki
        </h2>
        <ul className={styles.grid}>
          {left.map((b, i) => (
            <BadgeCard key={b.id} badge={b} index={got.length + i} />
          ))}
        </ul>
      </section>
    </Screen>
  )
}

function BadgeCard({ badge: b, index }: { badge: Badge; index: number }) {
  const won = b.unlockedAt !== null
  return (
    <li
      className={`${styles.card} ${won ? styles.won : styles.locked}`}
      style={{ animationDelay: `calc(var(--stagger) * ${String(Math.min(index, 12))})` }}
    >
      <Emblem id={b.id} unlocked={won} size={68} />
      <h3 className={styles.name}>{b.name}</h3>
      {won ? (
        <>
          <p className={styles.quote}>{b.line}</p>
          <p className={`${styles.meta} num`}>{date(b.unlockedAt ?? 0)}</p>
        </>
      ) : (
        <>
          <p className={styles.hint}>
            <span className="visually-hidden">Locked. </span>
            {b.hint}
          </p>
          {b.progress && b.progress.need > 1 ? (
            <div className={styles.progress}>
              <span className={`${styles.meta} num`}>
                {b.progress.have.toLocaleString('en-IN')}/{b.progress.need.toLocaleString('en-IN')}
              </span>
              <span className={styles.track} aria-hidden="true">
                <span style={{ transform: `scaleX(${String(ratio(b))})` }} />
              </span>
            </div>
          ) : null}
        </>
      )}
    </li>
  )
}
