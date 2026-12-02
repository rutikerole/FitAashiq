// Rishta Meter (ADR-027): the person's relationship status with the gym, derived from the
// workout history and nothing else (ADR-003: derive, don't store). Every point is traceable to
// a rule, a count and the moment it was earned, so "level 4" can always be explained.
import { addDays, daysBetween, weekKey, weekStart } from '../dates.ts'
import { detectPR, type SetValues } from '../stats/pr.ts'
import type { LoadType } from '../types.ts'
import { exercise, hasExercise } from './candidates.ts'

/** A finished session (status 'done'). */
export interface HistorySession {
  id: string
  startedAt: number
  planId: string
}

/** A logged set. Only working sets of finished sessions count for anything here. */
export interface HistorySet {
  sessionId: string
  exerciseId: string
  kind: 'warmup' | 'work'
  kg: number | null
  reps: number | null
  sec: number | null
  doneAt: number
}

export type RuleId = 'workout' | 'week_goal' | 'record' | 'comeback' | 'streak'

export interface Rule {
  id: RuleId
  /** Points each time the rule is met. */
  each: number
  label: string
  /** How the rule is counted, in plain words. */
  how: string
}

/** The rules, in the order the breakdown lists them. */
export const RULES: readonly Rule[] = [
  { id: 'workout', each: 10, label: 'Har workout', how: 'Every finished workout.' },
  {
    id: 'week_goal',
    each: 25,
    label: 'Hafte ka vaada poora',
    how: "Every week your weekly goal was met. A past week is judged by its own plan's goal when that was lower, so a new plan never takes back a week you kept.",
  },
  {
    id: 'record',
    each: 15,
    label: 'Naya record',
    how: 'Every new record on a workout summary, up to 2 per workout.',
  },
  {
    id: 'comeback',
    each: 20,
    label: 'Wapsi',
    how: 'Every workout after a break of 14 days or more.',
  },
  {
    id: 'streak',
    each: 50,
    label: '4 hafte lagaataar',
    how: 'Every 4 weeks in a row with the goal met.',
  },
]

/** Records that count per workout: a PR-heavy beginner phase must not outrun showing up. */
export const RECORDS_PER_WORKOUT = 2
/** A gap this long before a workout makes it a comeback. */
export const COMEBACK_DAYS = 14
/** A streak milestone every this many kept weeks. */
export const STREAK_EVERY = 4

export interface LevelDef {
  level: number
  name: string
  /** Points needed to reach it. */
  min: number
  line: string
}

// Paced so level 2 comes with the first workout and Saat Janam takes about a year of regular
// training: three workouts a week, the weekly goal kept, about one record a workout (~112
// pyaar a week) reaches it in about 46 weeks; without records it takes about 18 months.
export const LEVELS: readonly LevelDef[] = [
  { level: 1, name: 'Crush', min: 0, line: 'Nazar mil gayi. Ab pehli date pe chalo.' },
  { level: 2, name: 'Pehli Date', min: 10, line: 'Pehli mulaqat ho gayi. Dil abhi bhi dhak-dhak.' },
  { level: 3, name: 'Dating', min: 120, line: 'Ab milna-julna regular hai.' },
  { level: 4, name: 'Committed', min: 500, line: 'Ab yeh timepass nahi raha.' },
  { level: 5, name: 'Sagaai', min: 1400, line: 'Angoothi pehna di. Gym ne bhi haan bol di.' },
  { level: 6, name: 'Shaadi', min: 3000, line: 'Gym ab ghar ka hissa hai.' },
  { level: 7, name: 'Saat Janam', min: 5200, line: 'Yeh rishta saat janam ka hai.' },
]
export const MAX_LEVEL = LEVELS.length

export interface RishtaInput {
  /** Finished sessions, in any order. */
  sessions: readonly HistorySession[]
  /** Sets of any session; those of unfinished sessions and warm-ups are ignored. */
  sets: readonly HistorySet[]
  /** Sessions per week that keep the streak today (streakGoalFor). */
  goal: number
  /**
   * The default weekly goal of the plan a session was trained on (streakGoalFor(null, its days
   * per week)), when that plan is known. A past week is judged by the lower of `goal` and its own
   * plans' goals: what was earned stays earned when the plan is rebuilt (ADR-027).
   */
  planGoal?: WeekGoalOf
  /** Paused weeks as local-Monday keys: they never break a run (ADR-009). */
  paused: ReadonlySet<string>
  /** Plans trained in youth mode: no estimated-1RM records (ADR-010). */
  noEstimate: (planId: string) => boolean
  now: number
  /** recordsBySession of these sessions and sets, when the caller already has it. */
  records?: ReadonlyMap<string, readonly string[]>
}

export interface BreakdownLine extends Rule {
  count: number
  points: number
}

export interface Rishta {
  level: number
  name: string
  line: string
  points: number
  /** Points still needed for the next level; null at the top. */
  toNext: number | null
  next: LevelDef | null
  /** 0..1 through the current level (1 at the top). */
  progress: number
  breakdown: BreakdownLine[]
  /** When each level was reached (index = level - 1); null if not yet, or level 1. */
  reachedAt: (number | null)[]
}

interface Earned {
  rule: RuleId
  at: number
}

export function levelFor(points: number): LevelDef {
  let hit = LEVELS[0] as LevelDef
  for (const l of LEVELS) if (points >= l.min) hit = l
  return hit
}

function group<T>(items: readonly T[], key: (t: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const t of items) {
    const list = out.get(key(t))
    if (list) list.push(t)
    else out.set(key(t), [t])
  }
  return out
}

/** Sessions sorted by start (ties by id, so the order never depends on input order). */
function chronological<T extends HistorySession>(sessions: readonly T[]): T[] {
  return [...sessions].sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : 1))
}

/**
 * Exercises with a new record, per finished session: exactly what each workout summary lists
 * under "Naye records" (its working sets against every working set of other finished sessions
 * logged before it started, at most one record per exercise). One pass in time order with a
 * per-weight summary of the bar to beat, so two years of history cost milliseconds; the summary
 * gives detectPR the same answer the full list of earlier sets would (rishta.test.ts checks it
 * against the full list).
 */
export function recordsBySession(
  sessions: readonly HistorySession[],
  sets: readonly HistorySet[],
  noEstimate: (planId: string) => boolean,
): Map<string, string[]> {
  const done = new Set(sessions.map((s) => s.id))
  const work = sets
    .filter((s) => s.kind === 'work' && done.has(s.sessionId) && hasExercise(s.exerciseId))
    .sort((a, b) => a.doneAt - b.doneAt)
  const own = group(work, (s) => s.sessionId)
  const byExercise = group(work, (s) => s.exerciseId)
  const bars = new Map<string, Bar>()
  const out = new Map<string, string[]>()
  let next = 0
  for (const session of chronological(sessions)) {
    for (; next < work.length; next++) {
      const s = work[next] as HistorySet
      if (s.doneAt >= session.startedAt) break
      let b = bars.get(s.exerciseId)
      if (!b) bars.set(s.exerciseId, (b = new Bar()))
      b.add(s)
    }
    const mine = own.get(session.id) ?? []
    // A session's own sets never count against it. One logged before its start (the clock was
    // changed mid-workout) is already in the running bar, so that rare session is measured
    // against the full list instead.
    const clockChanged = mine.some((s) => s.doneAt < session.startedAt)
    const hits: string[] = []
    for (const id of new Set(mine.map((s) => s.exerciseId))) {
      const load: LoadType = exercise(id).load
      const prior = clockChanged
        ? (byExercise.get(id) ?? []).filter(
            (p) => p.sessionId !== session.id && p.doneAt < session.startedAt,
          )
        : (bars.get(id)?.prior() ?? [])
      const opts = { noEstimate: noEstimate(session.planId) }
      if (mine.some((s) => s.exerciseId === id && detectPR(s, load, prior, opts) !== null))
        hits.push(id)
    }
    if (hits.length > 0) out.set(session.id, hits)
  }
  return out
}

/**
 * The best of every earlier set of one exercise, per weight. detectPR only ever asks for maxima
 * (heaviest weight, best reps or seconds at a weight or heavier, best estimated 1RM), so per
 * weight it needs the most reps, the most reps up to 10 (the estimate's range) and the most
 * seconds.
 */
class Bar {
  private byKg = new Map<number, { reps: number; reps10: number; sec: number }>()
  private cache: SetValues[] | null = null
  add(s: SetValues) {
    const kg = s.kg ?? 0
    const reps = s.reps ?? 0
    const cur = this.byKg.get(kg) ?? { reps: 0, reps10: 0, sec: 0 }
    this.byKg.set(kg, {
      reps: Math.max(cur.reps, reps),
      reps10: reps <= 10 ? Math.max(cur.reps10, reps) : cur.reps10,
      sec: Math.max(cur.sec, s.sec ?? 0),
    })
    this.cache = null
  }
  prior(): SetValues[] {
    if (this.cache) return this.cache
    const rows: SetValues[] = []
    for (const [kg, b] of this.byKg) {
      rows.push({ kg, reps: b.reps, sec: b.sec })
      if (b.reps10 !== b.reps) rows.push({ kg, reps: b.reps10, sec: b.sec })
    }
    return (this.cache = rows)
  }
}

/** A plan's default weekly goal by its id; undefined when the plan is not known. */
export type WeekGoalOf = (planId: string) => number | undefined

export interface KeptWeek {
  /** Local Monday 00:00. */
  week: number
  /** The goal this week was judged by: the lower of today's and its own plans' (at least 1). */
  goal: number
  /** When the goal was met: the start of the week's goal-th workout. */
  at: number
  /** Kept weeks in a row up to and including this one. */
  run: number
}

/**
 * Weeks whose sessions reached the goal, in order, with the run each one extends. Counted like
 * the streak's best run (ADR-009): a paused week that missed its goal is skipped, a missed one
 * ends the run, and the current week only counts once kept.
 *
 * Each week is judged by the goal that applied to it: the lower of today's `goal` and the
 * default goal of every plan its sessions were trained on (`planGoal`). A rebuild to more days
 * therefore never re-locks a week kept on the old plan, and a stricter goal never takes points
 * away. Without `planGoal`, every week is judged by `goal`.
 */
export function keptWeeks(
  sessions: readonly HistorySession[],
  goal: number,
  paused: ReadonlySet<string>,
  now: number,
  planGoal?: WeekGoalOf,
): KeptWeek[] {
  const sorted = chronological(sessions)
  const byWeek = new Map<number, HistorySession[]>()
  for (const s of sorted) {
    const w = weekStart(s.startedAt)
    const list = byWeek.get(w)
    if (list) list.push(s)
    else byWeek.set(w, [s])
  }
  const out: KeptWeek[] = []
  const first = sorted[0]
  if (!first) return out
  const thisWeek = weekStart(now)
  let run = 0
  for (let w = weekStart(first.startedAt); w <= thisWeek; w = weekStart(addDays(w, 7))) {
    const list = byWeek.get(w) ?? []
    let need = goal
    for (const s of list) need = Math.min(need, planGoal?.(s.planId) ?? goal)
    need = Math.max(1, need)
    const at = list[need - 1]?.startedAt
    if (at !== undefined) {
      run += 1
      out.push({ week: w, goal: need, at, run })
    } else if (w !== thisWeek && !paused.has(weekKey(w))) run = 0
  }
  return out
}

/** Everything earned, with when it was earned, and how many kept weeks had a lower goal. */
function earnings(input: RishtaInput): { earned: Earned[]; easier: number } {
  const sessions = chronological(input.sessions)
  const earned: Earned[] = []
  const records = input.records ?? recordsBySession(sessions, input.sets, input.noEstimate)

  sessions.forEach((s, i) => {
    earned.push({ rule: 'workout', at: s.startedAt })
    const prs = Math.min(RECORDS_PER_WORKOUT, records.get(s.id)?.length ?? 0)
    for (let k = 0; k < prs; k++) earned.push({ rule: 'record', at: s.startedAt })
    const prev = sessions[i - 1]
    if (prev && daysBetween(prev.startedAt, s.startedAt) >= COMEBACK_DAYS)
      earned.push({ rule: 'comeback', at: s.startedAt })
  })
  let easier = 0
  for (const k of keptWeeks(sessions, input.goal, input.paused, input.now, input.planGoal)) {
    earned.push({ rule: 'week_goal', at: k.at })
    if (k.run % STREAK_EVERY === 0) earned.push({ rule: 'streak', at: k.at })
    if (k.goal < Math.max(1, input.goal)) easier += 1
  }
  return { earned: earned.sort((a, b) => a.at - b.at), easier }
}

/** The weekly-goal rule's words, with how many of its weeks an earlier plan's goal judged. */
function weekGoalHow(how: string, easier: number): string {
  if (easier === 0) return how
  const weeks = easier === 1 ? '1 week was' : `${String(easier)} weeks were`
  return `${how} ${weeks} kept on an earlier plan's lower goal.`
}

const each = new Map(RULES.map((r) => [r.id, r.each]))

/** The Rishta: level, points, what is left, and exactly where every point came from. */
export function rishta(input: RishtaInput): Rishta {
  const { earned, easier } = earnings(input)
  const counts = new Map<RuleId, number>()
  const reachedAt: (number | null)[] = LEVELS.map(() => null)
  let points = 0
  for (const e of earned) {
    counts.set(e.rule, (counts.get(e.rule) ?? 0) + 1)
    points += each.get(e.rule) ?? 0
    for (const l of LEVELS)
      if (l.level > 1 && points >= l.min && reachedAt[l.level - 1] === null)
        reachedAt[l.level - 1] = e.at
  }
  const cur = levelFor(points)
  const next = LEVELS[cur.level] ?? null
  return {
    level: cur.level,
    name: cur.name,
    line: cur.line,
    points,
    toNext: next ? next.min - points : null,
    next,
    progress: next ? (points - cur.min) / (next.min - cur.min) : 1,
    breakdown: RULES.map((r) => {
      const n = counts.get(r.id) ?? 0
      const how = r.id === 'week_goal' ? weekGoalHow(r.how, easier) : r.how
      return { ...r, how, count: n, points: n * r.each }
    }),
    reachedAt,
  }
}
