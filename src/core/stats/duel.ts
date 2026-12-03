// "Purana Tu vs Naya Tu" as a card (ADR-035): the same lift, months apart, side by side. Pure and
// deterministic. Every number comes from the strength curve's own series (liftSeries), so the card,
// the curve and the records wall always agree on what a session's value was and which set gave it.
import { withHand, type Said } from '../perHand.ts'
import type { LoadType } from '../types.ts'
import { toDisplayWeight, type Units } from '../units.ts'
import { MONTHS } from './calendar.ts'
import { liftSeries, percentGain, type LiftSession, type LiftSet, type Metric } from './records.ts'

/** "Then" must be at least this many calendar months before "now". */
export const MIN_MONTHS = 3
/** The Summary only offers the card when "then" is at least about half a year back. */
export const SUMMARY_MIN_MONTHS = 6

export interface DuelSide {
  sessionId: string
  /** The session's start. */
  at: number
  /** The plotted value: e1RM or heaviest weight in kg, reps or seconds. */
  value: number
  /** The set behind the value (the curve's own tie-break). */
  set: LiftSet
}

export interface Duel {
  metric: Metric
  then: DuelSide
  now: DuelSide
  /** Whole percent from then to now (the records wall's `percentGain`); may be negative or 0. */
  gain: number
  /** Both sessions fell on the same weekday (local time). */
  sameWeekday: boolean
}

/** The same local clock time `months` calendar months earlier (31 Mar − 1 month → 28/29 Feb). */
export function monthsBefore(at: number, months: number): number {
  const d = new Date(at)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() - months)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return d.getTime()
}

/**
 * The duel for one exercise, or null when there is no honest one.
 * - The values are the strength curve's (`liftSeries`, with the same `noEstimate` rule for
 *   under-18s): e1RM, or the heaviest weight when the curve plots that, reps for bodyweight lifts
 *   and seconds for holds. A session that lifted nothing is not on the curve, so it is never
 *   either side.
 * - "Now" is the latest session on the curve, or `nowId` (null if that session is not on it).
 * - "Then" is the session closest to a year before "now" (ties to the earlier), among those at
 *   least `minMonths` (default 3) calendar months older. With under a year of history that is
 *   simply the oldest. None that old: null.
 */
export function pickDuel(
  sessions: readonly LiftSession[],
  load: LoadType,
  {
    noEstimate = false,
    nowId,
    minMonths = MIN_MONTHS,
  }: { noEstimate?: boolean; nowId?: string; minMonths?: number } = {},
): Duel | null {
  const series = liftSeries(sessions, load, { noEstimate })
  const now =
    nowId === undefined ? series.points.at(-1) : series.points.find((p) => p.sessionId === nowId)
  if (!now) return null
  const latest = monthsBefore(now.x, minMonths)
  const target = monthsBefore(now.x, 12)
  let then: (typeof series.points)[number] | undefined
  for (const p of series.points) {
    if (p.x > latest) continue
    // Points are oldest first, so a tie keeps the earlier one.
    if (!then || Math.abs(p.x - target) < Math.abs(then.x - target)) then = p
  }
  if (!then) return null
  const gain = percentGain(then.y, now.y)
  if (gain === null) return null
  return {
    metric: series.metric,
    then: { sessionId: then.sessionId, at: then.x, value: then.y, set: then.from },
    now: { sessionId: now.sessionId, at: now.x, value: now.y, set: now.from },
    gain,
    sameWeekday: new Date(then.x).getDay() === new Date(now.x).getDay(),
  }
}

/** Whether "then" is at least `months` calendar months before "now". */
export function spans(duel: Duel, months: number): boolean {
  return duel.then.at <= monthsBefore(duel.now.at, months)
}

// ---------- words (what the card and its description say) ----------

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

/** What a gain means for each measure (the strength curve's words). */
export const GAIN_WORD: Record<Metric, string> = {
  e1rm: 'stronger',
  kg: 'heavier',
  reps: 'more reps',
  sec: 'longer hold',
}

export interface DuelSideText {
  /** "4 Dec 2025". */
  date: string
  /** The set behind the value: "80 × 6", "15 reps", "45 s". */
  set: string
  /** The value: "96 kg e1RM", "40 kg/haath", "15 reps". */
  value: Said
}

export interface DuelText {
  then: DuelSideText
  now: DuelSideText
  /** "+28%", "0%", "−8%" (a real minus sign). */
  percent: string
  /** "stronger", or for no gain "barabar", for a loss "comeback loading". */
  word: string
  /** "same Tuesday" when both fell on that weekday, else null (the dates say when). */
  weekday: string | null
}

export const shortDate = (at: number) => {
  const d = new Date(at)
  return `${String(d.getDate())} ${MONTHS[d.getMonth()] ?? ''} ${String(d.getFullYear())}`
}

const trim1 = (n: number) => String(Math.round(n * 10) / 10)

function sideText(side: DuelSide, metric: Metric, units: Units, hand: boolean): DuelSideText {
  const date = shortDate(side.at)
  if (metric === 'reps') {
    const n = String(side.value)
    return { date, set: `${n} reps`, value: { shown: `${n} reps`, spoken: `${n} reps` } }
  }
  if (metric === 'sec') {
    const n = String(side.value)
    return { date, set: `${n} s hold`, value: { shown: `${n} s`, spoken: `${n} seconds` } }
  }
  const unit = units === 'metric' ? 'kg' : 'lb'
  const w = withHand(`${trim1(toDisplayWeight(side.value, units))} ${unit}`, hand)
  const tag = metric === 'e1rm' ? ' e1RM' : ''
  return {
    date,
    set: `${trim1(toDisplayWeight(side.set.kg ?? 0, units))} × ${String(side.set.reps ?? 0)}`,
    value: { shown: w.shown + tag, spoken: w.spoken + tag },
  }
}

/** The card's words, in the person's units, with the per-hand mark where it applies. */
export function duelText(duel: Duel, units: Units, hand: boolean): DuelText {
  const g = duel.gain
  return {
    then: sideText(duel.then, duel.metric, units, hand),
    now: sideText(duel.now, duel.metric, units, hand),
    percent: g > 0 ? `+${String(g)}%` : g < 0 ? `−${String(-g)}%` : '0%',
    word: g > 0 ? GAIN_WORD[duel.metric] : g < 0 ? 'comeback loading' : 'barabar',
    weekday: duel.sameWeekday ? `same ${WEEKDAYS[new Date(duel.now.at).getDay()] ?? ''}` : null,
  }
}
