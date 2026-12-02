// One pass over the logs for the Progress screen (ADR-030): lifetime totals, sets per day for the
// Ishq Calendar, and each lift's sessions for the records wall. Two years of training is about
// 12,000 sets, so everything Progress shows comes from this single walk.
import { dayKey } from '../dates.ts'
import type { SetValues } from './pr.ts'
import type { LiftSession, LiftSet } from './records.ts'

export interface DoneSession {
  id: string
  startedAt: number
  endedAt: number | null
}

export interface LoggedSet extends SetValues {
  sessionId: string
  exerciseId: string
  kind: 'warmup' | 'work'
  /** Kept with the set so a tie between two equal sets is settled the same way everywhere. */
  id?: string
  doneAt?: number
}

export interface Lifetime {
  /** Finished workouts ("dates"). */
  workouts: number
  /** Σ weight × reps over every working set: the sum of each workout's "Volume". */
  kg: number
  /** Σ reps over every working set (bodyweight training lifts no kg). */
  reps: number
  /** Σ each workout's "Time" (finish − start). */
  ms: number
}

export interface DaySession {
  id: string
  at: number
  /** Working sets logged in the session. */
  sets: number
}

export interface Digest {
  lifetime: Lifetime
  /** Local day ('YYYY-MM-DD') → finished sessions started that day. */
  days: Map<string, DaySession[]>
  /** Exercise → its working sets per finished session. */
  lifts: Map<string, LiftSession[]>
}

/** `sessions`: the finished ones only. Sets of any other session are ignored. */
export function digest(sessions: readonly DoneSession[], sets: readonly LoggedSet[]): Digest {
  const byId = new Map<string, DoneSession>()
  const count = new Map<string, number>()
  let ms = 0
  for (const s of sessions) {
    byId.set(s.id, s)
    count.set(s.id, 0)
    ms += Math.max(0, (s.endedAt ?? s.startedAt) - s.startedAt)
  }
  let kg = 0
  let reps = 0
  const perLift = new Map<string, Map<string, LiftSet[]>>()
  for (const set of sets) {
    if (set.kind !== 'work' || !byId.has(set.sessionId)) continue
    count.set(set.sessionId, (count.get(set.sessionId) ?? 0) + 1)
    const r = set.reps ?? 0
    if (r > 0) {
      reps += r
      if ((set.kg ?? 0) > 0) kg += (set.kg ?? 0) * r
    }
    let lift = perLift.get(set.exerciseId)
    if (!lift) perLift.set(set.exerciseId, (lift = new Map<string, LiftSet[]>()))
    let list = lift.get(set.sessionId)
    if (!list) lift.set(set.sessionId, (list = [] as LiftSet[]))
    list.push({ kg: set.kg, reps: set.reps, sec: set.sec, id: set.id, doneAt: set.doneAt })
  }

  const days = new Map<string, DaySession[]>()
  for (const s of sessions) {
    const key = dayKey(s.startedAt)
    const list = days.get(key) ?? []
    list.push({ id: s.id, at: s.startedAt, sets: count.get(s.id) ?? 0 })
    days.set(key, list)
  }
  const lifts = new Map<string, LiftSession[]>()
  for (const [exerciseId, bySession] of perLift)
    lifts.set(
      exerciseId,
      [...bySession].map(([sessionId, list]) => ({
        sessionId,
        at: byId.get(sessionId)?.startedAt ?? 0,
        sets: list,
      })),
    )
  return { lifetime: { workouts: sessions.length, kg, reps, ms }, days, lifts }
}
