// "Saal bhar ka ishq" (ADR-034): a year of training told as a story. Pure and deterministic: the
// same history, window and settings always give the same year. Nothing here is new maths for an
// idea the app already counts. Each number is worked out by the function that shows it elsewhere:
// totals by digest() (Progress' Lifetime card), the calendar and its best run by buildCalendar()
// (the Ishq Calendar), "most trained" by liftRecord().sessions (Progress' "Saare exercises"), the
// heaviest day's line by funEquivalent() seeded with the session id (that workout's summary),
// records by recordsBySession() (each summary's "Naye records"), the best record by rankRecords()
// (the records wall), muscle heat by regionSets() and heat() (the weekly muscle map), and the
// Rishta level by rishta().reachedAt (the Rishta sheet's ladder).
import { REGIONS } from '../data/regions.ts'
import { addDays, dayKey, startOfDay, weekStart } from '../dates.ts'
import { exercise, hasExercise } from '../engine/candidates.ts'
import { funEquivalent, type Equivalent } from '../fun/equivalents.ts'
import type { MuscleGroup, RegionId } from '../types.ts'
import type { Units } from '../units.ts'
import { buildCalendar, type CalendarModel } from './calendar.ts'
import {
  digest,
  type DaySession,
  type DoneSession,
  type Lifetime,
  type LoggedSet,
} from './digest.ts'
import { liftRecord, liftSeries, rankRecords, type LiftRecord } from './records.ts'
import { heat, regionSets } from './volume.ts'

/** Below this much history the year is a teaser, not a story: thin stats help nobody. */
export const MIN_WEEKS = 8
const DAY = 86_400_000

export interface WrappedWindow {
  /** Local midnight of the first day. */
  start: number
  /** Local midnight after the last day (exclusive). */
  end: number
  kind: 'rolling' | 'year'
  /** "2025" or "Pichle 365 din". */
  label: string
  /** A stable key for what was seen ("2025", "rolling-2026-12-03"). */
  key: string
}

/** The last 365 days, today included. */
export function rollingWindow(now: number): WrappedWindow {
  const end = addDays(startOfDay(now), 1)
  const start = addDays(end, -365)
  return { start, end, kind: 'rolling', label: 'Pichle 365 din', key: `rolling-${dayKey(now)}` }
}

/** A calendar year, 1 January to 31 December, local time. */
export function yearWindow(year: number): WrappedWindow {
  return {
    start: new Date(year, 0, 1).getTime(),
    end: new Date(year + 1, 0, 1).getTime(),
    kind: 'year',
    label: String(year),
    key: String(year),
  }
}

/**
 * The windows offered, the default first. The last 365 days always; the last calendar year too
 * once it has ended and was trained in for at least MIN_WEEKS. In January the year that just
 * ended comes first: that is when a year in review is wanted.
 */
export function wrappedWindows(firstAt: number | null, now: number): WrappedWindow[] {
  const rolling = rollingWindow(now)
  const today = new Date(now)
  const last = yearWindow(today.getFullYear() - 1)
  const offerYear =
    firstAt !== null && last.end - Math.max(firstAt, last.start) >= MIN_WEEKS * 7 * DAY
  if (!offerYear) return [rolling]
  return today.getMonth() === 0 ? [last, rolling] : [rolling, last]
}

/**
 * Enough history for a story: the first finished workout is at least MIN_WEEKS old (by local
 * days), and the window holds at least one of them.
 */
export function enoughHistory(firstAt: number | null, now: number): boolean {
  if (firstAt === null) return false
  return startOfDay(now) - startOfDay(firstAt) >= MIN_WEEKS * 7 * DAY - DAY / 2
}

/** Whole weeks of history so far (for the teaser's "3 of 8 hafte"). */
export function weeksSoFar(firstAt: number | null, now: number): number {
  if (firstAt === null) return 0
  return Math.max(0, Math.floor((startOfDay(now) - startOfDay(firstAt) + DAY / 2) / (7 * DAY)))
}

export interface WrappedSession extends DoneSession {
  planId: string
}

export interface WrappedInput {
  window: WrappedWindow
  /** Every finished session (any order); those outside the window are left out here. */
  sessions: readonly WrappedSession[]
  /** Every logged set; warm-ups and sets of other sessions are ignored. */
  sets: readonly LoggedSet[]
  /** recordsBySession() over the whole history: records are judged against everything earlier. */
  records: ReadonlyMap<string, readonly string[]>
  /** rishta().reachedAt over the whole history (index = level − 1). */
  reachedAt: readonly (number | null)[]
  /** The weekly goal the streak counts against today (streakGoalFor). */
  goal: number
  /** Paused weeks' Monday keys. */
  paused: ReadonlySet<string>
  /** The active plan's weekly set targets per region. */
  targets: Partial<Record<RegionId, number>>
  /** Youth plans plot no estimated 1RM (ADR-010), as on Progress. */
  noEstimate: boolean
  units: Units
}

export interface HeaviestDay {
  sessionId: string
  at: number
  /** Σ kg × reps, Σ reps, Σ seconds of its working sets: the summary's own totals. */
  kg: number
  reps: number
  sec: number
  /** The summary's fun line for that workout, word for word. */
  equivalent: Equivalent | null
}

export interface LoyalMonth {
  /** 'YYYY-MM', local time (as Progress' "Dates ki diary" groups). */
  key: string
  year: number
  month: number
  dates: number
}

export interface Ghosted {
  group: MuscleGroup
  /** The group's working sets as a share of what the plan asked for, over the window (0..). */
  share: number
}

export interface Wrapped {
  window: WrappedWindow
  /** Workouts, kg, reps and time in the window: digest().lifetime of the window's sessions. */
  totals: Lifetime
  /** The window as the Ishq Calendar draws it (hearts, heat and its best run of kept weeks). */
  calendar: CalendarModel
  /** Days with a finished workout. */
  activeDays: number
  /** The exercise trained on the most dates (Progress' "Saare exercises" order). */
  firstLove: { exerciseId: string; dates: number } | null
  heaviest: HeaviestDay | null
  loyalMonth: LoyalMonth | null
  /** Finished workouts per month of the window, oldest first (12 or 13 entries). */
  months: LoyalMonth[]
  /** Longest run of kept weeks inside the window. */
  bestRun: number
  /** Average weekly heat per region over the trained weeks (the muscle map's measure). */
  heat: Partial<Record<RegionId, number>>
  /** The group most loved (highest share), and the one waiting longest for a call. */
  loved: Ghosted | null
  ghosted: Ghosted | null
  /** New records in the window, as each summary listed them (uncapped). */
  records: number
  /** The top of the records wall among lifts whose best was set in the window. */
  bestRecord: LiftRecord | null
  /** Rishta level when the window opened and when it closed (1-based). */
  rishta: { from: number; to: number }
}

/** A group below this share of its asked-for sets is gently "ghosted"; above it, all is well. */
export const GHOSTED_BELOW = 0.6

const isCompound = (id: string) => hasExercise(id) && exercise(id).mechanic === 'compound'

/** The level held at time `t`: the highest whose reachedAt is at or before it. */
export function levelAt(reachedAt: readonly (number | null)[], t: number): number {
  let level = 1
  reachedAt.forEach((at, i) => {
    if (at !== null && at < t) level = Math.max(level, i + 1)
  })
  return level
}

export function wrapped(input: WrappedInput): Wrapped {
  const { window: win } = input
  const inWindow = (t: number) => t >= win.start && t < win.end
  const sessions = input.sessions.filter((s) => inWindow(s.startedAt))
  const ids = new Set(sessions.map((s) => s.id))
  const sets = input.sets.filter((s) => ids.has(s.sessionId))
  const d = digest(sessions, sets)

  // The calendar: the Ishq Calendar's own model, ending on the window's last day, with every
  // week the window touches. Days outside the window are given no sessions.
  const lastDay = addDays(win.end, -1)
  const weeks = Math.round((weekStart(lastDay) - weekStart(win.start)) / (7 * DAY)) + 1
  const days = new Map<string, DaySession[]>()
  for (const [k, v] of d.days) days.set(k, v)
  const calendar = buildCalendar({
    days,
    now: lastDay,
    paused: input.paused,
    goal: input.goal,
    weeks,
  })

  // Pehli mohabbat: the lift on the most dates, ties by id (Progress' "Saare exercises").
  const lifts: LiftRecord[] = []
  for (const [id, list] of d.lifts) {
    if (!hasExercise(id)) continue
    const r = liftRecord(id, liftSeries(list, exercise(id).load, { noEstimate: input.noEstimate }))
    if (r) lifts.push(r)
  }
  lifts.sort((a, b) => b.sessions - a.sessions || (a.exerciseId < b.exerciseId ? -1 : 1))
  const love = lifts[0]
  const firstLove = love ? { exerciseId: love.exerciseId, dates: love.sessions } : null

  // The heaviest day: the workout with the biggest summary "Volume" (reps when nothing had kg).
  const per = new Map<string, { kg: number; reps: number; sec: number }>()
  for (const s of sets) {
    if (s.kind !== 'work') continue
    let v = per.get(s.sessionId)
    if (!v) per.set(s.sessionId, (v = { kg: 0, reps: 0, sec: 0 }))
    v.kg += (s.kg ?? 0) * (s.reps ?? 0)
    v.reps += s.reps ?? 0
    v.sec += s.sec ?? 0
  }
  let heaviest: HeaviestDay | null = null
  const byKg = d.lifetime.kg > 0
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    const v = per.get(s.id)
    if (!v) continue
    const score = byKg ? v.kg : v.reps
    const best = heaviest ? (byKg ? heaviest.kg : heaviest.reps) : 0
    if (score > best) heaviest = { sessionId: s.id, at: s.startedAt, ...v, equivalent: null }
  }
  if (heaviest)
    heaviest.equivalent = funEquivalent(heaviest, { seed: heaviest.sessionId, units: input.units })

  // Months: finished workouts per local month; the most loyal has the most (the earlier on a tie).
  const months: LoyalMonth[] = []
  for (
    let m = new Date(win.start);
    m.getTime() < win.end;
    m = new Date(m.getFullYear(), m.getMonth() + 1, 1)
  ) {
    const year = m.getFullYear()
    const month = m.getMonth()
    months.push({
      key: `${String(year)}-${String(month + 1).padStart(2, '0')}`,
      year,
      month,
      dates: 0,
    })
  }
  for (const s of sessions) {
    const t = new Date(s.startedAt)
    const key = `${String(t.getFullYear())}-${String(t.getMonth() + 1).padStart(2, '0')}`
    const m = months.find((x) => x.key === key)
    if (m) m.dates += 1
  }
  let loyalMonth: LoyalMonth | null = null
  for (const m of months) if (m.dates > 0 && m.dates > (loyalMonth?.dates ?? 0)) loyalMonth = m

  // Muscles: the window's working sets by region, against the plan's weekly targets over the
  // weeks that were trained in (from the first workout in the window to its end).
  const first = sessions.reduce((min, s) => Math.min(min, s.startedAt), Infinity)
  const span = Number.isFinite(first)
    ? Math.max(1, Math.round((weekStart(lastDay) - weekStart(first)) / (7 * DAY)) + 1)
    : 1
  const load = regionSets(sets)
  const weekly: Partial<Record<RegionId, number>> = {}
  for (const [r, v] of Object.entries(load) as [RegionId, number][]) weekly[r] = v / span
  const avgHeat = heat(weekly, input.targets)
  const groups = new Map<MuscleGroup, { have: number; need: number }>()
  for (const r of REGIONS) {
    const target = input.targets[r.id] ?? 0
    if (target <= 0) continue
    const g = groups.get(r.group) ?? { have: 0, need: 0 }
    g.have += weekly[r.id] ?? 0
    g.need += target
    groups.set(r.group, g)
  }
  let loved: Ghosted | null = null
  let low: Ghosted | null = null
  for (const [group, g] of groups) {
    const share = g.have / g.need
    if (!loved || share > loved.share) loved = { group, share }
    if (!low || share < low.share) low = { group, share }
  }
  const ghosted = sessions.length > 0 && low && low.share < GHOSTED_BELOW ? low : null

  // Records: as each summary in the window listed them; the best by the records wall's order,
  // among lifts whose best (to the window's end) was set inside the window.
  let records = 0
  const recordLifts = new Set<string>()
  for (const s of sessions)
    for (const id of input.records.get(s.id) ?? []) {
      records += 1
      recordLifts.add(id)
    }
  const upTo = new Set(input.sessions.filter((s) => s.startedAt < win.end).map((s) => s.id))
  const all = digest(
    input.sessions.filter((s) => upTo.has(s.id)),
    input.sets.filter((s) => upTo.has(s.sessionId)),
  )
  const candidates: LiftRecord[] = []
  for (const id of recordLifts) {
    const list = all.lifts.get(id)
    if (!list || !hasExercise(id)) continue
    const r = liftRecord(id, liftSeries(list, exercise(id).load, { noEstimate: input.noEstimate }))
    if (r && inWindow(r.bestAt)) candidates.push(r)
  }
  const bestRecord = rankRecords(candidates, 1, isCompound)[0] ?? null

  return {
    window: win,
    totals: d.lifetime,
    calendar,
    activeDays: calendar.activeDays,
    firstLove,
    heaviest,
    loyalMonth,
    months,
    bestRun: calendar.bestRun,
    heat: avgHeat,
    loved: sessions.length > 0 ? loved : null,
    ghosted,
    records,
    bestRecord,
    rishta: { from: levelAt(input.reachedAt, win.start), to: levelAt(input.reachedAt, win.end) },
  }
}
