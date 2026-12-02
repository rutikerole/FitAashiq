import { useId } from 'react'
import type { Lifetime } from '../../../../core/stats/digest.ts'
import { bigNumber, hours } from '../../../../core/stats/format.ts'
import type { StreakState } from '../../../../core/stats/streak.ts'
import { KG_PER_LB, type Units } from '../../../../core/units.ts'
import { CountUp } from './CountUp.tsx'
import styles from './Hero.module.css'

const indian = (n: number) => bigNumber(n)
const western = (n: number) => bigNumber(n, 'western')

/**
 * Lifetime totals: every number is a sum of what each workout summary showed (ADR-030).
 * `lifetime` is null while the logs load: the card keeps its shape and counts up once they land.
 */
export function LifetimeCard({
  lifetime,
  fresh,
  units,
}: {
  lifetime: Lifetime | null
  /** Nothing finished yet. */
  fresh: boolean
  units: Units
}) {
  const metric = units === 'metric'
  // Bodyweight training lifts no kg: its lifetime number is reps.
  const byReps = lifetime !== null && lifetime.workouts > 0 && lifetime.kg <= 0
  const big =
    lifetime === null
      ? null
      : byReps
        ? lifetime.reps
        : metric
          ? lifetime.kg
          : lifetime.kg / KG_PER_LB
  const unit = byReps ? 'reps' : metric ? 'kg' : 'lb'
  return (
    <section
      className={styles.lifetime}
      aria-labelledby="lifetime-title"
      aria-busy={lifetime === null || undefined}
    >
      <h2 id="lifetime-title" className={styles.kicker}>
        Lifetime ishq
      </h2>
      <p className={styles.bigLine}>
        {big === null ? (
          <span className={`${styles.big} num`}>{'\u00a0'}</span>
        ) : (
          <CountUp
            id={`lifetime-${unit}`}
            value={big}
            format={metric ? indian : western}
            className={`${styles.big} num`}
          />
        )}{' '}
        <span className={styles.bigUnit}>{lifetime === null ? '' : unit}</span>
      </p>
      <p className={styles.caption}>
        {fresh
          ? 'Pehli date ke baad yahan ginti shuru hogi.'
          : lifetime === null
            ? '\u00a0'
            : byReps
              ? 'Ab tak itne reps. Har ek, ishq mein.'
              : 'Ab tak utha liya. Pyaar bhaari hai.'}
      </p>
      <dl className={styles.stats}>
        <div>
          <dt>
            Dates <span className="visually-hidden">(workouts)</span>
          </dt>
          <dd>
            {lifetime === null ? (
              '\u00a0'
            ) : (
              <CountUp
                id="lifetime-workouts"
                value={lifetime.workouts}
                format={indian}
                className="num"
              />
            )}
          </dd>
        </div>
        <div>
          <dt>Ghante</dt>
          <dd>
            {lifetime === null ? (
              '\u00a0'
            ) : (
              <>
                <CountUp id="lifetime-hours" value={lifetime.ms} format={hours} className="num" />
                <span className="visually-hidden"> hours</span>
              </>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}

const FLAME =
  'M12 21c4 0 7-2.8 7-6.6 0-3.4-2.6-5.5-4-8.4-1 2.3-2.4 3.2-3.6 3.2.6-2.6-.2-5-2.4-6.7C9.4 6 5 9.2 5 14.4 5 18.2 8 21 12 21Z'

/** "Dil ki lau": the weekly streak (ADR-009), gold from 6 weeks like the badge. */
export function StreakCard({
  streak,
  pausedThisWeek,
}: {
  streak: StreakState
  pausedThisWeek: boolean
}) {
  const gradient = useId()
  const tier = streak.current === 0 ? 'ember' : streak.current >= 6 ? 'gold' : 'flame'
  const { done, goal, kept } = streak.thisWeek
  const weeks = (n: number) => `${String(n)} ${n === 1 ? 'hafta' : 'hafte'}`
  const left = goal - done
  const message =
    pausedThisWeek && !kept
      ? 'Is hafta pause pe hai. Streak safe.'
      : kept
        ? 'Is hafte ka vaada poora. Rest days never break it.'
        : `${String(left)} aur ${left === 1 ? 'date' : 'dates'} is hafte${
            streak.current === 0 ? ', aur streak shuru.' : '. Rest days never break it.'
          }`
  return (
    <section className={styles.streak} data-tier={tier} aria-labelledby="streak-title">
      <div className={styles.flame} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="72" height="72">
          <defs>
            <linearGradient id={gradient} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" className={styles.stopLow} />
              <stop offset="1" className={styles.stopHigh} />
            </linearGradient>
          </defs>
          <path d={FLAME} fill={`url(#${gradient})`} className={styles.flamePath} />
        </svg>
      </div>
      <div className={styles.streakText}>
        <h2 id="streak-title" className={styles.kicker}>
          Streak
        </h2>
        <p className={styles.streakN}>
          <span className="num">{streak.current}</span>{' '}
          <span className={styles.streakUnit}>{streak.current === 1 ? 'hafta' : 'hafte'}</span>
        </p>
        <p className={styles.sub}>{message}</p>
      </div>
      <div className={styles.week}>
        <ol className={styles.dots} aria-hidden="true">
          {Array.from({ length: Math.min(goal, 7) }, (_, i) => (
            <li key={i} data-on={i < done} />
          ))}
        </ol>
        <p className={styles.weekText}>
          <span className="num">
            {done}/{goal}
          </span>{' '}
          is hafte
        </p>
        {streak.best > 0 ? (
          <p className={styles.best}>
            Best <span className="num">{weeks(streak.best)}</span>
          </p>
        ) : null}
      </div>
    </section>
  )
}
