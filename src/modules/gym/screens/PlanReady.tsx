import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLine } from '../../../app/useCopy.ts'
import { exercise } from '../../../core/engine/candidates.ts'
import { explainWarning, SPLIT_LABEL } from '../../../core/engine/explain.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import type { RegionId } from '../../../core/types.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Kicker, LoveLine } from '../../../ui/components/Layout.tsx'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { SAFETY } from '../safety.ts'
import styles from './PlanReady.module.css'

/** The plan reveal after onboarding: skippable theatre, then straight to training. */
export function PlanReady() {
  const { plan, profile } = useApp()
  const line = useCopyLine('plan_ready')
  if (!plan || !profile) return null
  const totalSets = plan.days.reduce((n, d) => n + d.slots.reduce((m, s) => m + s.sets, 0), 0)
  return (
    <main className={styles.page} aria-label="Your plan is ready">
      <Kicker>Rishta pakka</Kicker>
      <h1 className={styles.title}>
        {SPLIT_LABEL[plan.split]}
        <span className={styles.sub}>
          {plan.days.length} {plan.days.length === 1 ? 'day' : 'days'} · {plan.sessionMinutes} min ·{' '}
          <span className="num">{totalSets}</span> sets/week
        </span>
      </h1>
      <LoveLine text={line} />
      <ol className={styles.days}>
        {plan.days.map((d, i) => {
          const heat: Partial<Record<RegionId, number>> = {}
          for (const s of d.slots) heat[s.region] = Math.min(1, (heat[s.region] ?? 0) + s.sets / 3)
          return (
            <li
              key={d.id}
              className={styles.day}
              style={{ animationDelay: `${String(900 + i * 60)}ms` }}
            >
              <MuscleMap heat={heat} size="sm" label={`Muscles in ${DAY_NAMES[d.kind]}`} />
              <div>
                <h2 className={styles.dayName}>{DAY_NAMES[d.kind]}</h2>
                <p className={styles.list}>
                  {d.slots
                    .map(
                      (s, i) =>
                        `${i > 0 && s.pair !== undefined && d.slots[i - 1]?.pair === s.pair ? '+ ' : i > 0 ? '· ' : ''}${exercise(s.exerciseId).name}`,
                    )
                    .join(' ')}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
      {plan.days.some((d) => d.slots.some((s) => s.pair !== undefined)) ? (
        <p className={styles.note}>
          “+” marks a superset: one set of each, back to back, then a single rest.
        </p>
      ) : null}
      {plan.warnings.length > 0 ? (
        <ul className={styles.warnings}>
          {plan.warnings.map((w, i) => {
            const x = explainWarning(w)
            return (
              <li key={i}>
                <strong>{x.title}.</strong> {x.body}
              </li>
            )
          })}
        </ul>
      ) : null}
      {plan.modes.youth ? <p className={styles.note}>{SAFETY.youth}</p> : null}
      <div className={styles.dock}>
        <Button
          size="hero"
          block
          onClick={() => {
            navigate('/', { replace: true })
          }}
        >
          Pehla workout dekho
        </Button>
        <div className={styles.row}>
          <Button
            variant="secondary"
            onClick={() => {
              navigate('/plan/why')
            }}
          >
            Why this plan?
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              navigate('/plan')
            }}
          >
            Pick exercises
          </Button>
        </div>
      </div>
    </main>
  )
}
