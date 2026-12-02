import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../../../../app/context.ts'
import { startOfDay, weekKey } from '../../../../core/dates.ts'
import { letterFacts, type LetterFacts } from '../../../../core/engine/letters.ts'
import { recordsBySession, rishta, type Rishta } from '../../../../core/engine/rishta.ts'
import { yaadein, type Badge } from '../../../../core/engine/yaadein.ts'
import { streakGoalFor } from '../../../../core/stats/streak.ts'
import { db, weekOf } from '../../../../db/db.ts'
import { useNow } from '../../hooks.ts'

export interface History {
  rishta: Rishta
  badges: Badge[]
  facts: LetterFacts
  /** The first workout's start: it names this history (a wipe or another backup starts anew). */
  since: number | null
  /** This week is paused (ill, injured, travelling). */
  pausedNow: boolean
}

/**
 * The last history worked out in this page, and what it was worked out from. Two years of sets
 * take ~280 ms to read at 6x CPU throttle: going back to Home (or on to Yaadein) must not pay
 * that again when nothing changed. Sets only change during a workout (no finished session's
 * sets are ever edited), an import, or a delete-all, and each of those changes the set count,
 * the newest set or the finished sessions, which the key covers.
 */
let last: { key: string; value: History } | null = null

/**
 * The Rishta, the Yaadein and the letter facts, live from the database (ADR-027). Only lazy
 * chunks use it (Home's Rishta card, the Yaadein screen): none of it is in the first download.
 */
export function useHistory(): History | undefined {
  const { plan, settings, profile } = useApp()
  // Everything here moves with the day at most (a week rolls over, a wait grows by a day).
  const today = startOfDay(useNow(60_000))
  const goal = streakGoalFor(settings.streakGoal, plan?.daysPerWeek ?? 3)
  const youthNow = plan?.modes.youth === true
  const sex = profile?.sex ?? 'unspecified'
  const homeKit = profile !== undefined && profile.equipment !== 'gym'
  return useLiveQuery(async () => {
    const [sessions, flags, plans, count, newest] = await Promise.all([
      db.sessions.where('status').equals('done').toArray(),
      db.weekFlags.toArray(),
      db.plans.toArray(),
      db.sets.count(),
      db.sets.orderBy('doneAt').last(),
    ])
    const key = JSON.stringify([
      goal,
      youthNow,
      sex,
      homeKit,
      today,
      count,
      newest?.id ?? '',
      newest?.doneAt ?? 0,
      flags.map((f) => `${weekOf(f)}:${f.reason}`),
      plans.map((p) => `${p.id}:${String(p.modes.youth)}`),
      sessions.map((s) => `${s.id}:${String(s.startedAt)}:${String(s.deload)}:${s.atHome ?? ''}`),
    ])
    if (last?.key === key) return last.value
    const sets = await db.sets.toArray()
    const now = Date.now()
    const paused = new Set(flags.map(weekOf))
    // Judged by the plan each session was trained on, as its summary does (ADR-010).
    const youth = new Map(plans.map((p) => [p.id, p.modes.youth]))
    const noEstimate = (planId: string) => youth.get(planId) ?? youthNow
    const records = recordsBySession(sessions, sets, noEstimate)
    const since = sessions.reduce<number | null>(
      (min, s) => (min === null || s.startedAt < min ? s.startedAt : min),
      null,
    )
    const value: History = {
      rishta: rishta({ sessions, sets, goal, paused, noEstimate, now, records }),
      badges: yaadein({ sessions, sets, records, goal, paused, sex, homeKit, now }),
      facts: letterFacts(sessions, sets, records, now),
      since,
      pausedNow: paused.has(weekKey(now)),
    }
    last = { key, value }
    return value
  }, [goal, youthNow, sex, homeKit, today])
}
