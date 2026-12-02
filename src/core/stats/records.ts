// What a lift's strength curve plots, and the records wall (ADR-030). Pure functions of the logs.
import type { LoadType } from '../types.ts'
import { e1rm, type SetValues } from './pr.ts'

/** e1rm and kg are in kg; reps and sec are counts. */
export type Metric = 'e1rm' | 'kg' | 'reps' | 'sec'

export interface LiftSession {
  sessionId: string
  at: number
  /** Working sets of this exercise in this finished session. */
  sets: readonly SetValues[]
}

export interface SeriesPoint {
  x: number
  y: number
  sessionId: string
  /** The set that gave this value (traceability: "116.7 kg e1RM, from 100 kg × 5"). */
  from: SetValues
}

/** The set with the highest value; the first one wins a tie. */
function top(sets: readonly SetValues[], value: (s: SetValues) => number): SeriesPoint['from'] {
  let best = sets[0] ?? { kg: null, reps: null, sec: null }
  for (const s of sets) if (value(s) > value(best)) best = s
  return best
}

export interface LiftSeries {
  metric: Metric
  /** One point per session, oldest first. */
  points: SeriesPoint[]
}

/**
 * One measure per lift (the rules ExerciseDetail has used since v1):
 * - weighted lifts plot the best estimated 1RM per session, but only if every session has a set
 *   it can be estimated from (1–10 reps); otherwise the heaviest weight lifted for a rep, so
 *   high-rep sessions never put raw kg on an e1RM line;
 * - `noEstimate` (under-18s, ADR-010) always plots the heaviest weight;
 * - a weighted session with no completed rep (failed attempts saved as 0 reps) is left out, not
 *   drawn as a drop to zero;
 * - bodyweight lifts plot the most reps, timed holds the longest hold.
 */
export function liftSeries(
  sessions: readonly LiftSession[],
  load: LoadType,
  { noEstimate = false }: { noEstimate?: boolean } = {},
): LiftSeries {
  const sorted = [...sessions].sort((a, b) => a.at - b.at)
  if (load === 'time' || load === 'reps') {
    const key = load === 'time' ? 'sec' : 'reps'
    const value = (x: SetValues) => x[key] ?? 0
    return {
      metric: load === 'time' ? 'sec' : 'reps',
      points: sorted.map((s) => {
        const from = top(s.sets, value)
        return { x: s.at, y: Math.max(0, value(from)), sessionId: s.sessionId, from }
      }),
    }
  }
  const real = sorted.filter((s) => s.sets.some((x) => (x.reps ?? 0) >= 1))
  const byE1rm =
    !noEstimate && real.every((s) => s.sets.some((x) => e1rm(x.kg ?? 0, x.reps ?? 0) !== null))
  const value = (x: SetValues) =>
    byE1rm ? (e1rm(x.kg ?? 0, x.reps ?? 0) ?? 0) : (x.reps ?? 0) >= 1 ? (x.kg ?? 0) : 0
  return {
    metric: byE1rm ? 'e1rm' : 'kg',
    points: real.map((s) => {
      const from = top(s.sets, value)
      return { x: s.at, y: Math.max(0, value(from)), sessionId: s.sessionId, from }
    }),
  }
}

/** Whole percent from `first` to `best`; null when there is nothing to compare against. */
export function percentGain(first: number, best: number): number | null {
  if (!(first > 0) || !Number.isFinite(best)) return null
  return Math.round(((best - first) / first) * 100)
}

export interface LiftRecord {
  exerciseId: string
  metric: Metric
  best: number
  bestAt: number
  /** The set behind the best value. */
  bestSet: SetValues
  first: number
  firstAt: number
  /** First session → best, in whole percent; null until there is a second session. */
  gain: number | null
  sessions: number
  /** The plotted value per session, oldest first (the sparkline). */
  values: number[]
}

/** A lift's record card, or null if nothing of it can be plotted yet. */
export function liftRecord(exerciseId: string, series: LiftSeries): LiftRecord | null {
  const [head] = series.points
  if (!head) return null
  let best = head
  for (const p of series.points) if (p.y > best.y) best = p
  return {
    exerciseId,
    metric: series.metric,
    best: best.y,
    bestAt: best.x,
    bestSet: best.from,
    first: head.y,
    firstAt: head.x,
    gain: series.points.length > 1 ? percentGain(head.y, best.y) : null,
    sessions: series.points.length,
    values: series.points.map((p) => p.y),
  }
}

/** Ids are ASCII slugs: a plain comparison is stable and far cheaper than localeCompare. */
export const byId = (a: { exerciseId: string }, b: { exerciseId: string }) =>
  a.exerciseId < b.exerciseId ? -1 : a.exerciseId > b.exerciseId ? 1 : 0

/** e1RM lifts first, then lifts shown by their heaviest weight, then reps and holds. */
const GROUP: Record<Metric, number> = { e1rm: 0, kg: 1, reps: 2, sec: 2 }

/**
 * The records wall: the top lifts by estimated 1RM; then lifts whose curve shows the heaviest
 * weight instead (under-18s, high-rep work), by that weight; then, to fill the wall for
 * bodyweight training, the most-trained rep and hold exercises. A heaviest weight is never
 * ranked against an estimate. Ties go to the lift trained more often, then by id.
 */
export function rankRecords(records: readonly LiftRecord[], limit = 5): LiftRecord[] {
  return [...records]
    .filter((r) => r.best > 0)
    .sort((a, b) => {
      const g = GROUP[a.metric] - GROUP[b.metric]
      if (g !== 0) return g
      if (GROUP[a.metric] < 2) return b.best - a.best || b.sessions - a.sessions || byId(a, b)
      return b.sessions - a.sessions || (b.gain ?? -1) - (a.gain ?? -1) || byId(a, b)
    })
    .slice(0, limit)
}
