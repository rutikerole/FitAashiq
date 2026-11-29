import { addDays, daysBetween, weekKey, weekStart } from '../dates.ts'

export interface StreakInput {
  /** Start times of completed sessions. */
  sessions: readonly number[]
  /** Sessions per week that count as "kept". */
  goal: number
  /**
   * Paused weeks as local-Monday keys ('YYYY-MM-DD'). A pause only ever protects: a paused week
   * that missed its goal is skipped (neither breaks nor extends), one that met it still counts.
   */
  paused: ReadonlySet<string>
  now: number
}

export interface StreakState {
  /** Consecutive kept weeks, including this week once its goal is met. */
  current: number
  best: number
  thisWeek: { done: number; goal: number; kept: boolean }
  /** Last full week was missed (and not paused) after a streak existed. */
  brokeLastWeek: boolean
  /** Days since the most recent session, null if none. */
  daysSinceLast: number | null
}

/**
 * Weekly streak (ADR-009): a week is kept when its sessions reach the goal. Rest days can never
 * break it; a paused week (sick / injured / travel) that missed its goal is skipped over, and one
 * that met it still counts (a pause never costs a kept week).
 */
export function streak({ sessions, goal, paused, now }: StreakInput): StreakState {
  const perWeek = new Map<number, number>()
  for (const t of sessions) {
    const w = weekStart(t)
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1)
  }
  const thisWeek = weekStart(now)
  const doneThisWeek = perWeek.get(thisWeek) ?? 0
  const keptThisWeek = doneThisWeek >= goal
  const first = sessions.length > 0 ? weekStart(Math.min(...sessions)) : thisWeek

  // Walk back over finished weeks.
  let run = 0
  let w = weekStart(addDays(thisWeek, -1))
  while (w >= first) {
    if ((perWeek.get(w) ?? 0) >= goal) run += 1
    else if (!paused.has(weekKey(w))) break
    w = weekStart(addDays(w, -1))
  }
  const current = run + (keptThisWeek ? 1 : 0)

  // Best run over the whole history.
  let best = 0
  let streakRun = 0
  for (let cur = first; cur <= thisWeek; cur = weekStart(addDays(cur, 7))) {
    if ((perWeek.get(cur) ?? 0) >= goal) {
      streakRun += 1
      best = Math.max(best, streakRun)
    } else if (cur !== thisWeek && !paused.has(weekKey(cur))) streakRun = 0
  }

  const lastWeek = weekStart(addDays(thisWeek, -1))
  const brokeLastWeek =
    sessions.some((t) => weekStart(t) < lastWeek) &&
    !paused.has(weekKey(lastWeek)) &&
    (perWeek.get(lastWeek) ?? 0) < goal

  const latest = sessions.length > 0 ? Math.max(...sessions) : null
  return {
    current,
    best: Math.max(best, current),
    thisWeek: { done: doneThisWeek, goal, kept: keptThisWeek },
    brokeLastWeek,
    daysSinceLast: latest === null ? null : daysBetween(latest, now),
  }
}

/**
 * The weekly goal the streak counts against: the person's own goal, never above the days the
 * plan trains (a goal set at 5 days must not fail every week after a change to 3).
 */
export function streakGoalFor(streakGoal: number | null, daysPerWeek: number): number {
  return Math.min(streakGoal ?? daysPerWeek, daysPerWeek)
}
