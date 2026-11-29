import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLine } from '../../../app/useCopy.ts'
import { exercise, hasExercise } from '../../../core/engine/candidates.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { detectPR, type PR } from '../../../core/stats/pr.ts'
import { regionSets } from '../../../core/stats/volume.ts'
import type { RegionId } from '../../../core/types.ts'
import { formatWeight, toDisplayWeight } from '../../../core/units.ts'
import { db } from '../../../db/db.ts'
import { priorWorkSets } from '../../../db/repo.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Card, Header, Kicker, LoveLine, Screen } from '../../../ui/components/Layout.tsx'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { formatClock, useStats } from '../hooks.ts'
import styles from './Summary.module.css'

interface SessionPR {
  exerciseId: string
  pr: PR
}

/** Workout summary: what you did, what you broke (records), what you lit up. */
export function Summary({ id, review = false }: { id: string; review?: boolean }) {
  const { plan, settings } = useApp()
  const youthNow = plan?.modes.youth === true
  const stats = useStats()
  const data = useLiveQuery(async () => {
    const session = await db.sessions.get(id)
    if (!session) return null
    // No estimated 1RM for under-18s (ADR-010), judged by the plan the session was trained on:
    // an age edit later must not add or remove records from an old review.
    const youth = (await db.plans.get(session.planId))?.modes.youth ?? youthNow
    const sets = (await db.sets.where('sessionId').equals(id).toArray()).filter(
      (s) => s.kind === 'work',
    )
    sets.sort((a, b) => a.doneAt - b.doneAt)
    // Recompute PRs against earlier sessions (derived, never stored: ADR-003).
    const prs: SessionPR[] = []
    for (const exId of [...new Set(sets.map((s) => s.exerciseId))]) {
      if (!hasExercise(exId)) continue
      // Earlier finished sessions only, matching how the logger detects PRs.
      const earlier = (await priorWorkSets(exId, id)).filter((p) => p.doneAt < session.startedAt)
      let best: PR | null = null
      for (const s of sets.filter((x) => x.exerciseId === exId)) {
        const pr = detectPR(s, exercise(exId).load, earlier, { noEstimate: youth })
        if (pr && (!best || pr.value - pr.previous >= best.value - best.previous)) best = pr
      }
      if (best) prs.push({ exerciseId: exId, pr: best })
    }
    return { session, sets, prs }
  }, [id, youthNow])

  const weekJustKept =
    !review &&
    stats !== undefined &&
    stats.streak.thisWeek.kept &&
    stats.streak.thisWeek.done === stats.streak.thisWeek.goal
  const line = useCopyLine(
    review ? null : weekJustKept ? 'streak_kept' : 'workout_done',
    { streak: stats?.streak.current },
    String(weekJustKept),
  )

  if (data === undefined) return null
  if (data === null)
    return (
      <Screen label="Workout not found">
        <Header
          title="Workout not found"
          onBack={() => {
            navigate('/progress')
          }}
        />
      </Screen>
    )

  const { session, sets, prs } = data
  const duration = (session.endedAt ?? session.startedAt) - session.startedAt
  const volume = sets.reduce((sum, s) => sum + (s.kg ?? 0) * (s.reps ?? 0), 0)
  const load = regionSets(sets)
  const perSession = (r: RegionId) =>
    Math.max(1, (plan?.targets[r] ?? 4) / Math.max(1, plan?.daysPerWeek ?? 3))
  const heat: Partial<Record<RegionId, number>> = {}
  for (const [r, v] of Object.entries(load) as [RegionId, number][]) heat[r] = v / perSession(r)
  const units = settings.units

  return (
    <Screen label="Workout summary">
      {review ? (
        <Header
          title={DAY_NAMES[session.kind]}
          onBack={() => {
            window.history.back()
          }}
        />
      ) : null}
      {!review ? (
        <div className={styles.hero}>
          <Kicker>{weekJustKept ? 'Hafte ka vaada poora' : 'Date poori hui'}</Kicker>
          <h1 className={styles.title}>{DAY_NAMES[session.kind]}</h1>
        </div>
      ) : (
        <Kicker>
          {new Date(session.startedAt).toLocaleString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Kicker>
      )}
      <LoveLine text={line} />
      <dl className={styles.stats}>
        <div>
          <dt>Time</dt>
          <dd className="num">{formatClock(duration)}</dd>
        </div>
        <div>
          <dt>Sets</dt>
          <dd className="num">{sets.length}</dd>
        </div>
        <div>
          <dt>Volume</dt>
          <dd className="num">
            {volume > 0
              ? `${String(Math.round(toDisplayWeight(volume, units)))} ${units === 'metric' ? 'kg' : 'lb'}`
              : '—'}
          </dd>
        </div>
      </dl>
      {!review && plan?.volumeRaised?.by === id ? (
        <Card>
          <Kicker>Naya block, zyada pyaar</Kicker>
          <p>
            You recovered well from that block, so your plan now has {plan.volumeRaised.sets} more
            working {plan.volumeRaised.sets === 1 ? 'set' : 'sets'} a week. They are already in your
            plan; see “Why this plan” for the details.
          </p>
        </Card>
      ) : null}
      {prs.length > 0 ? (
        <Card className={styles.prs}>
          <Kicker>Naye records</Kicker>
          <ul className={styles.prList}>
            {prs.map(({ exerciseId, pr }) => (
              <li key={exerciseId}>
                <span>{exercise(exerciseId).name}</span>
                <span className={`${styles.prValue} num`}>
                  {pr.kind === 'time'
                    ? `${String(pr.value)} s`
                    : pr.kind === 'reps' || pr.kind === 'reps_at_weight'
                      ? `${String(pr.value)} reps`
                      : formatWeight(pr.value, units)}
                  {pr.kind === 'e1rm' ? ' e1RM' : ''}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <Card>
        <Kicker>Aaj kya jala</Kicker>
        <MuscleMap heat={heat} size="md" label="Muscles trained in this workout" />
      </Card>
      <Card>
        <Kicker>Exercises</Kicker>
        <ul className={styles.exList}>
          {/* One row per exercise actually trained, in session order: an exercise swapped out
              mid-session keeps its own sets under its own name. */}
          {session.items
            .flatMap((item) => {
              const inSlot = sets.filter((s) => s.slotId === item.slotId)
              const ids = [...new Set(inSlot.map((s) => s.exerciseId))]
              return ids.map((exerciseId) => ({
                key: `${item.slotId}|${exerciseId}`,
                exerciseId,
                done: inSlot.filter((s) => s.exerciseId === exerciseId),
              }))
            })
            .map(({ key, exerciseId, done }) => {
              if (!hasExercise(exerciseId)) return null
              const e = exercise(exerciseId)
              return (
                <li key={key}>
                  <span className={styles.exName}>{e.name}</span>
                  <span className={`${styles.exSets} num`}>
                    {done
                      .map((s) =>
                        e.load === 'time'
                          ? `${String(s.sec ?? 0)}s`
                          : e.load === 'reps'
                            ? String(s.reps ?? 0)
                            : `${String(toDisplayWeight(s.kg ?? 0, units))}×${String(s.reps ?? 0)}`,
                      )
                      .join('  ')}
                  </span>
                </li>
              )
            })}
        </ul>
      </Card>
      {!review ? (
        <Button
          size="hero"
          block
          onClick={() => {
            navigate('/', { replace: true })
          }}
        >
          Shukriya. Ghar chalo.
        </Button>
      ) : null}
    </Screen>
  )
}
