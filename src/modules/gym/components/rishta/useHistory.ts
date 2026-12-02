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
    const [sessions, sets, flags, plans] = await Promise.all([
      db.sessions.where('status').equals('done').toArray(),
      db.sets.toArray(),
      db.weekFlags.toArray(),
      db.plans.toArray(),
    ])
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
    return {
      rishta: rishta({ sessions, sets, goal, paused, noEstimate, now, records }),
      badges: yaadein({ sessions, sets, records, goal, paused, sex, homeKit, now }),
      facts: letterFacts(sessions, sets, records, now),
      since,
      pausedNow: paused.has(weekKey(now)),
    }
  }, [goal, youthNow, sex, homeKit, today])
}
