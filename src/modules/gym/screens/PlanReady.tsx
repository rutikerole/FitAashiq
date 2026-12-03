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

/** Angles of the sparks the seal throws out (degrees). */
const SPARKS = [0, 40, 80, 120, 160, 200, 240, 280, 320]

/** The plan reveal after onboarding: skippable theatre, then straight to training. */
export function PlanReady() {
  const { plan, profile } = useApp()
  const line = useCopyLine('plan_ready')
  if (!plan || !profile) return null
  const totalSets = plan.days.reduce((n, d) => n + d.slots.reduce((m, s) => m + s.sets, 0), 0)
  return (
    <main className={styles.page} aria-label="Your plan is ready">
      {/* The reward: a seal pressed on the plan, a bloom of light, rings and sparks (decor). */}
      <div className={styles.seal} aria-hidden="true">
        <span className={styles.bloom} />
        <span className={styles.ring} />
        <span className={styles.ring} />
        {SPARKS.map((a) => (
          <span key={a} className={styles.spark} style={{ rotate: `${String(a)}deg` }} />
        ))}
        <svg className={styles.heart} viewBox="0 0 512 512" width="76" height="76">
          <path
            fill="var(--accent)"
            d="M256 440 104 292c-58-56-60-146-2-190 52-40 118-24 154 32 36-56 102-72 154-32 58 44 56 134-2 190Z"
          />
          <g fill="var(--bg)">
            <rect x="150" y="231" width="212" height="22" rx="6" />
            <rect x="164" y="190" width="30" height="104" rx="8" />
            <rect x="134" y="208" width="22" height="68" rx="7" />
            <rect x="318" y="190" width="30" height="104" rx="8" />
            <rect x="356" y="208" width="22" height="68" rx="7" />
          </g>
        </svg>
      </div>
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
              style={{ animationDelay: `${String(1000 + i * 90)}ms` }}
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
            Kyun yeh plan?
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              navigate('/plan')
            }}
          >
            Exercises chuno
          </Button>
        </div>
      </div>
    </main>
  )
}
