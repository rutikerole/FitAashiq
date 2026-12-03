import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import { exercise, hasExercise, primaryRegion } from '../../../core/engine/candidates.ts'
import { MONTHS } from '../../../core/stats/calendar.ts'
import { recordFlags } from '../../../core/stats/chart.ts'
import { pickDuel } from '../../../core/stats/duel.ts'
import { liftRecord, liftSeries, type Metric } from '../../../core/stats/records.ts'
import { toDisplayWeight } from '../../../core/units.ts'
import { db, type SetRow } from '../../../db/db.ts'
import { Card, Empty, Header, Kicker, Screen, Section } from '../../../ui/components/Layout.tsx'
import { Demo as ExerciseDemo } from '../../../ui/demo/LazyDemo.tsx'
import { perHand, weightUnit, type Said } from '../../../core/perHand.ts'
import { Spoken } from '../../../ui/components/Spoken.tsx'
import { DuelButton } from '../../../ui/share/DuelButton.tsx'
import { StrengthChart } from '../components/progress/StrengthChart.tsx'
import sheet from '../components/sheets.module.css'
import { useNow } from '../hooks.ts'
import styles from './Progress.module.css'

const KICKER: Record<Metric, string> = {
  e1rm: 'Best estimated 1RM per session',
  kg: 'Heaviest weight per session',
  sec: 'Longest hold',
  reps: 'Most reps',
}
const GAIN: Record<Metric, string> = {
  e1rm: 'stronger',
  kg: 'heavier',
  reps: 'more reps',
  sec: 'longer hold',
}
const date = (t: number) => {
  const d = new Date(t)
  return `${String(d.getDate())} ${MONTHS[d.getMonth()] ?? ''} ${String(d.getFullYear())}`
}
const round1 = (n: number) => Math.round(n * 10) / 10

/** One exercise: its strength curve, demo, cues and sessions. */
export function ExerciseDetail({ id }: { id: string }) {
  const { settings, plan } = useApp()
  const [playing, setPlaying] = useState(true)
  const now = useNow(3_600_000)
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
    const bySession = new Map<string, SetRow[]>()
    for (const s of sets) {
      if (s.kind !== 'work' || !sessions.has(s.sessionId)) continue
      const list = bySession.get(s.sessionId)
      if (list) list.push(s)
      else bySession.set(s.sessionId, [s])
    }
    return [...bySession.entries()]
      .map(([sid, list]) => ({
        sessionId: sid,
        at: sessions.get(sid)?.startedAt ?? 0,
        sets: list.sort((a, b) => a.order - b.order),
      }))
      .sort((a, b) => a.at - b.at)
  }, [id])

  const e = hasExercise(id) ? exercise(id) : null
  const youth = plan?.modes.youth === true // no estimated 1RM for under-18s (ADR-010)
  const curve = useMemo(() => {
    if (!e) return null
    const series = liftSeries(history ?? [], e.load, { noEstimate: youth })
    const weight = series.metric === 'e1rm' || series.metric === 'kg'
    const show = (y: number) => (weight ? toDisplayWeight(y, units) : y)
    // Records, the best and the gain are worked out in kg, exactly as the records wall does
    // (liftRecord), and only then rounded for display: both screens name the same set and the
    // same "% stronger" in either unit.
    const flags = recordFlags(series.points.map((p) => p.y))
    const points = series.points.map((p, i) => ({
      x: p.x,
      y: show(p.y),
      record: flags[i] === true,
    }))
    const record = liftRecord(id, series)
    return {
      metric: series.metric,
      weight,
      points,
      best: record ? { x: record.bestAt, y: show(record.best) } : undefined,
      bestSet: record?.bestSet,
      first: record ? { x: record.firstAt, y: show(record.first) } : undefined,
      gain: record?.gain ?? null,
      records: new Set(series.points.filter((_, i) => flags[i]).map((p) => p.sessionId)),
      // Purana Tu vs Naya Tu (ADR-035): the latest session against the one about a year before.
      duel: pickDuel(history ?? [], e.load, { noEstimate: youth }),
    }
  }, [e, id, history, youth, units])

  if (!e || !curve)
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
  // A dumbbell pair's curve reads "kg/haath", read out "kg per hand" (src/core/perHand.ts).
  const unit: Said =
    curve.metric === 'sec'
      ? { shown: 's', spoken: 's' }
      : curve.metric === 'reps'
        ? { shown: 'reps', spoken: 'reps' }
        : weightUnit(units, perHand(e))
  const { points, best, first, bestSet, gain } = curve

  const demo = (
    <>
      <div className={sheet.demo}>
        <ExerciseDemo
          exercise={e}
          size={220}
          playing={playing}
          // A looping animation needs a pause (WCAG 2.2.2); the demo draws it only when it animates.
          pause={{
            className: sheet.badge,
            onToggle: () => {
              setPlaying((p) => !p)
            },
          }}
        />
      </div>
      <p className={styles.sub}>
        {regionInfo(primaryRegion(e)).label} · {regionInfo(primaryRegion(e)).hint}
      </p>
    </>
  )

  return (
    <Screen label={e.name}>
      <Header
        title={e.name}
        onBack={() => {
          window.history.back()
        }}
      />
      {best ? (
        <Card className={styles.curveCard}>
          <Kicker>{KICKER[curve.metric]}</Kicker>
          <div className={styles.curveHead}>
            <p className={styles.big}>
              <span className="num">
                {`${String(round1(best.y))} `}
                <Spoken {...unit} />
              </span>
            </p>
            {gain !== null && gain > 0 ? (
              <p className={styles.gain}>
                <span className="num">+{gain}%</span> {GAIN[curve.metric]}
                <span className={styles.gainSince}> since you started</span>
              </p>
            ) : null}
          </div>
          <p className={styles.trace}>
            Best on {date(best.x)}
            {curve.weight && bestSet
              ? `, from ${String(toDisplayWeight(bestSet.kg ?? 0, units))} × ${String(bestSet.reps ?? 0)}`
              : ''}
            {points.length > 1 && first ? (
              <>
                {` · Shuru: ${String(round1(first.y))} `}
                <Spoken {...unit} />
                {` on ${date(first.x)}`}
              </>
            ) : null}
          </p>
          {points.length > 1 ? (
            <StrengthChart
              points={points}
              unit={unit.shown}
              spokenUnit={unit.spoken}
              decimals={curve.weight ? 1 : 0}
              label={`${e.name}: ${KICKER[curve.metric]}, ${String(points.length)} sessions`}
              now={now}
            />
          ) : (
            <p className={styles.sub}>Abhi ek hi date. Agli date ke baad yahan trend dikhega.</p>
          )}
          {curve.duel ? (
            <DuelButton exerciseId={id} duel={curve.duel} units={units}>
              Duel card banao
            </DuelButton>
          ) : null}
        </Card>
      ) : null}
      {demo}
      {best || history === undefined ? null : (
        <Empty title="Abhi tak nahi kiya">
          <p>Ek baar log karo, iski kahani yahin se shuru hogi.</p>
        </Empty>
      )}
      <Section title="Form cues">
        <ul className={`${sheet.cues} ${styles.cueCard}`}>
          {e.cues.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </Section>
      <Section title="Common mistakes">
        <ul className={`${sheet.cues} ${sheet.mistakes} ${styles.cueCard}`}>
          {e.mistakes.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </Section>
      {history && history.length > 0 ? (
        <Section title="Har date">
          <ul className={styles.rows}>
            {[...history]
              .reverse()
              .slice(0, 10)
              .map((h) => (
                <li key={h.sessionId} className={styles.row}>
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>
                      {new Date(h.at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                      {curve.records.has(h.sessionId) ? (
                        <span className={styles.recordTag}> ★ record</span>
                      ) : null}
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
