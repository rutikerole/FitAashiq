import { useLiveQuery } from 'dexie-react-hooks'
import { useReducedMotion } from '../../../platform/motion.ts'
import { useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import { exercise, hasExercise, primaryRegion } from '../../../core/engine/candidates.ts'
import { e1rm } from '../../../core/stats/pr.ts'
import { toDisplayWeight } from '../../../core/units.ts'
import { db } from '../../../db/db.ts'
import { Card, Empty, Header, Kicker, Screen, Section } from '../../../ui/components/Layout.tsx'
import { Demo as ExerciseDemo } from '../../../ui/demo/LazyDemo.tsx'
import { LineChart } from '../components/LineChart.tsx'
import sheet from '../components/sheets.module.css'
import styles from './Progress.module.css'

/** One exercise: demo, cues, best numbers and the trend over time. */
export function ExerciseDetail({ id }: { id: string }) {
  const { settings, plan } = useApp()
  const [playing, setPlaying] = useState(true)
  const still = useReducedMotion()
  const units = settings.units
  const history = useLiveQuery(async () => {
    if (!hasExercise(id)) return []
    const sets = await db.sets
      .where('[exerciseId+doneAt]')
      .between([id, -Infinity], [id, Infinity])
      .toArray()
    const sessions = new Map(
      (await db.sessions.bulkGet([...new Set(sets.map((s) => s.sessionId))]))
        .filter((s) => s?.status === 'done')
        .map((s) => [s?.id, s]),
    )
    const bySession = new Map<string, typeof sets>()
    for (const s of sets) {
      if (s.kind !== 'work' || !sessions.has(s.sessionId)) continue
      bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s])
    }
    return [...bySession.entries()]
      .map(([sid, list]) => ({
        at: sessions.get(sid)?.startedAt ?? 0,
        sets: list.sort((a, b) => a.order - b.order),
      }))
      .sort((a, b) => a.at - b.at)
  }, [id])

  if (!hasExercise(id))
    return (
      <Screen label="Exercise not found">
        <Header
          title="Exercise not found"
          onBack={() => {
            navigate('/progress')
          }}
        />
      </Screen>
    )
  const e = exercise(id)
  type Values = { kg: number | null; reps: number | null; sec: number | null }
  const estimate = (s: Values) => e1rm(s.kg ?? 0, s.reps ?? 0)
  // One measure per chart: estimated 1RM only if every session has a set it can be estimated
  // from (1–10 reps); otherwise heaviest weight lifted for a rep, so high-rep sessions don't
  // plot raw kg on an e1RM line.
  // A weighted session with no completed rep (failed attempts saved as 0 reps) has nothing to
  // plot: it is left out rather than drawn as a drop to zero.
  const sessions = (history ?? []).filter(
    (h) => e.load !== 'weight' || h.sets.some((x) => (x.reps ?? 0) >= 1),
  )
  const byE1rm =
    e.load === 'weight' &&
    plan?.modes.youth !== true && // no estimated 1RM for under-18s (ADR-010)
    sessions.every((h) => h.sets.some((x) => estimate(x) !== null))
  const metric = (s: Values) =>
    e.load === 'time'
      ? (s.sec ?? 0)
      : e.load === 'reps'
        ? (s.reps ?? 0)
        : byE1rm
          ? (estimate(s) ?? 0)
          : (s.reps ?? 0) >= 1
            ? (s.kg ?? 0)
            : 0
  const points = sessions.map((h) => ({
    x: h.at,
    y:
      e.load === 'weight'
        ? toDisplayWeight(Math.max(...h.sets.map(metric)), units)
        : Math.max(...h.sets.map(metric)),
  }))
  const best = points.reduce((m, p) => Math.max(m, p.y), 0)
  const unitLabel =
    e.load === 'time' ? 's' : e.load === 'reps' ? 'reps' : units === 'metric' ? 'kg' : 'lb'

  return (
    <Screen label={e.name}>
      <Header
        title={e.name}
        onBack={() => {
          window.history.back()
        }}
      />
      <div className={sheet.demo}>
        <ExerciseDemo exercise={e} size={220} playing={playing} />
        {/* A looping animation needs a pause (WCAG 2.2.2), as in the exercise sheet. */}
        {/* Nothing animates under reduced motion (start and end poses instead): no pause. */}
        {still ? null : (
          <button
            type="button"
            className={sheet.badge}
            onClick={() => {
              setPlaying((p) => !p)
            }}
          >
            {playing ? 'Pause demo' : 'Play demo'}
          </button>
        )}
      </div>
      <p className={styles.sub}>
        {regionInfo(primaryRegion(e)).label} · {regionInfo(primaryRegion(e)).hint}
      </p>
      {points.length > 0 ? (
        <Card>
          <Kicker>
            {e.load === 'weight'
              ? byE1rm
                ? 'Best estimated 1RM per session'
                : 'Heaviest weight per session'
              : e.load === 'time'
                ? 'Longest hold'
                : 'Most reps'}
          </Kicker>
          <p className={styles.big}>
            <span className="num">{`${String(Math.round(best * 10) / 10)} ${unitLabel}`}</span>
          </p>
          {points.length > 1 ? (
            <LineChart
              points={points}
              label={`${e.name} trend over ${String(points.length)} sessions`}
              format={(y) => y.toFixed(e.load === 'weight' ? 1 : 0)}
            />
          ) : (
            <p className={styles.sub}>One session so far. The trend appears after your next one.</p>
          )}
        </Card>
      ) : (
        <Empty title="Abhi tak nahi kiya">
          <p>Log this exercise once and its history starts here.</p>
        </Empty>
      )}
      <Section title="Form cues">
        <ul className={sheet.cues}>
          {e.cues.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </Section>
      <Section title="Common mistakes">
        <ul className={`${sheet.cues} ${sheet.mistakes}`}>
          {e.mistakes.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </Section>
      {history && history.length > 0 ? (
        <Section title="Sessions">
          <ul className={styles.rows}>
            {[...history]
              .reverse()
              .slice(0, 10)
              .map((h) => (
                <li key={h.at} className={styles.row}>
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>
                      {new Date(h.at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                    <span className={`${styles.sub} num`}>
                      {h.sets
                        .map((s) =>
                          e.load === 'time'
                            ? `${String(s.sec ?? 0)}s`
                            : e.load === 'reps'
                              ? String(s.reps ?? 0)
                              : `${String(toDisplayWeight(s.kg ?? 0, units))}×${String(s.reps ?? 0)}`,
                        )
                        .join('  ')}
                    </span>
                  </span>
                </li>
              ))}
          </ul>
        </Section>
      ) : null}
    </Screen>
  )
}
