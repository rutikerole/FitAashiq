import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useApp } from '../../app/context.ts'
import { weekStart, weekKey } from '../../core/dates.ts'
import type { Coverage } from '../../core/engine/coverage.ts'
import { streak, streakGoalFor, type StreakState } from '../../core/stats/streak.ts'
import { heat, regionSets } from '../../core/stats/volume.ts'
import { db, weekOf, type SessionRow } from '../../db/db.ts'

export interface Stats {
  streak: StreakState
  /** Weekly fractional sets per region (this calendar week). */
  load: Coverage
  heat: Coverage
  /** Completed sessions on the active plan (drives rotation and the block position). */
  planDone: number
  done: SessionRow[]
  /** A week since the last workout was paused for illness or injury: welcome back gently. */
  recovering: boolean
}

/** Streak, weekly muscle volume and plan position, live from the database. */
export function useStats(): Stats | undefined {
  const { plan, settings } = useApp()
  // Re-run at least every minute so a phone left open overnight rolls into the new week.
  const minute = Math.floor(useNow(60_000) / 60_000)
  return useLiveQuery(async () => {
    const now = Date.now()
    const [done, flags, weekSets] = await Promise.all([
      db.sessions.where('status').equals('done').toArray(),
      db.weekFlags.toArray(),
      db.sets.where('doneAt').aboveOrEqual(weekStart(now)).toArray(),
    ])
    done.sort((a, b) => b.startedAt - a.startedAt)
    const goal = streakGoalFor(settings.streakGoal, plan?.daysPerWeek ?? 3)
    const load = regionSets(weekSets)
    return {
      streak: streak({
        sessions: done.map((s) => s.startedAt),
        goal,
        paused: new Set(flags.map(weekOf)),
        now,
      }),
      load,
      heat: heat(load, plan?.targets ?? {}),
      planDone: plan ? done.filter((s) => s.planId === plan.id).length : 0,
      done,
      recovering: flags.some(
        (f) =>
          (f.reason === 'sick' || f.reason === 'injured') &&
          weekOf(f) >= weekKey(done[0]?.startedAt ?? 0),
      ),
    }
  }, [plan?.id, plan?.targets, settings.streakGoal, minute])
}

/** Re-renders every `ms` while `active` (timers, elapsed time). */
export function useNow(ms: number, active = true): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => {
      setNow(Date.now())
    }, ms)
    const onVisible = () => {
      setNow(Date.now())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ms, active])
  return now
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m)}:${String(s).padStart(2, '0')}`
}
