// The Ishq Calendar (ADR-030): a year of training as 53 weeks × 7 days, weeks starting on Monday
// like the streak (ADR-009). Pure: the component only draws this model.
import { addDays, dayKey, weekKey, weekStart } from '../dates.ts'
import type { DaySession } from './digest.ts'
import { streak } from './streak.ts'

export type Heat = 0 | 1 | 2 | 3 | 4 | 5

export interface CalendarDay {
  key: string
  /** Local midnight. */
  at: number
  /** Working sets that day. */
  sets: number
  /** Finished sessions started that day. */
  sessions: number
  /** The session a tap opens (see sessionToOpen); null on a rest day. */
  open: string | null
  heat: Heat
  today: boolean
  future: boolean
}

export interface CalendarWeek {
  /** Local Monday, 'YYYY-MM-DD' (the key paused weeks use). */
  key: string
  start: number
  /** Paused from the skip flow (sick / injured / travel): it never breaks the streak. */
  paused: boolean
  days: CalendarDay[]
}

export interface CalendarModel {
  weeks: CalendarWeek[]
  /** Month names over the first column of each month (columns kept ≥ 3 apart). */
  months: { col: number; label: string }[]
  today: { col: number; row: number }
  /** Median working sets on a training day in this window: the person's normal day. */
  typical: number
  /** Finished sessions ("dates") in the window. */
  dates: number
  /** Days with at least one session. */
  activeDays: number
  sets: number
  /** Longest run of kept weeks inside the window, by the streak's own rule. */
  bestRun: number
}

export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

/**
 * The session a tap on a day opens when there were several: the one with the most working sets
 * (the real workout, not a short extra), then the later one.
 */
export function sessionToOpen(list: readonly DaySession[]): string | null {
  let pick: DaySession | null = null
  for (const s of list)
    if (!pick || s.sets > pick.sets || (s.sets === pick.sets && s.at > pick.at)) pick = s
  return pick?.id ?? null
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0
  const v = [...values].sort((a, b) => a - b)
  const mid = v.length >> 1
  return v.length % 2 ? (v[mid] ?? 0) : ((v[mid - 1] ?? 0) + (v[mid] ?? 0)) / 2
}

/**
 * Colour step for a day, against the person's own normal day (`typical` sets): a bodyweight
 * beginner's full session glows as brightly as a powerlifter's. A normal day is the brand pink
 * (4); a quarter more than normal is the brightest (5); lighter days are deeper reds. Any
 * finished session shows, even one with no working sets.
 */
export function heatFor(sets: number, sessions: number, typical: number): Heat {
  if (sets <= 0) return sessions > 0 ? 1 : 0
  if (typical <= 0) return 4
  const r = sets / typical
  return r < 0.5 ? 1 : r < 0.75 ? 2 : r < 0.9 ? 3 : r < 1.25 ? 4 : 5
}

export function buildCalendar({
  days,
  now,
  paused,
  goal,
  weeks = 53,
}: {
  days: ReadonlyMap<string, readonly DaySession[]>
  now: number
  /** Paused weeks' Monday keys. */
  paused: ReadonlySet<string>
  /** The weekly streak goal. */
  goal: number
  weeks?: number
}): CalendarModel {
  const todayKey = dayKey(now)
  const first = weekStart(addDays(weekStart(now), -7 * (weeks - 1)))
  const grid: CalendarWeek[] = []
  const active: number[] = []
  const starts: number[] = []
  let sets = 0
  let today = { col: weeks - 1, row: 0 }
  let past = true
  for (let col = 0, start = first; col < weeks; col++, start = weekStart(addDays(start, 7))) {
    const week: CalendarDay[] = []
    for (let row = 0; row < 7; row++) {
      const at = addDays(start, row)
      const key = dayKey(at)
      const list = past ? (days.get(key) ?? []) : []
      const daySets = list.reduce((s, x) => s + x.sets, 0)
      if (list.length > 0) {
        active.push(daySets)
        sets += daySets
        for (const s of list) starts.push(s.at)
      }
      const isToday = key === todayKey
      if (isToday) today = { col, row }
      week.push({
        key,
        at,
        sets: daySets,
        sessions: list.length,
        open: sessionToOpen(list),
        heat: 0,
        today: isToday,
        future: !past,
      })
      if (isToday) past = false
    }
    grid.push({ key: weekKey(start), start, paused: paused.has(weekKey(start)), days: week })
  }
  const typical = median(active)
  for (const w of grid) for (const d of w.days) d.heat = heatFor(d.sets, d.sessions, typical)

  // A label on every column whose Monday starts a new month; the first column's label gives way
  // to a month that starts within 3 columns of it.
  const months: { col: number; label: string }[] = []
  grid.forEach((w, col) => {
    const d = new Date(w.start)
    const prev = grid[col - 1]
    if (prev && new Date(prev.start).getMonth() === d.getMonth()) return
    const name = MONTHS[d.getMonth()] ?? ''
    const label =
      d.getMonth() === 0 ? `${name} ’${String(d.getFullYear() % 100).padStart(2, '0')}` : name
    months.push({ col, label })
  })
  if (months.length > 1 && (months[1]?.col ?? 0) < 3) months.shift()

  return {
    weeks: grid,
    months,
    today,
    typical,
    dates: starts.length,
    activeDays: active.length,
    sets,
    bestRun: streak({ sessions: starts, goal, paused, now }).best,
  }
}

export type CalendarCell = { col: number; row: number }

/**
 * Where a navigation key moves the calendar's focus from `from` (ADR-030). Arrows move by day
 * (up/down, crossing week boundaries) and by week (left/right); Home/End go to the ends of a row
 * (with Ctrl, to the ends of the grid); PageUp/PageDown move four weeks. Nothing lands on a day
 * still to come (it clamps to today), and at the grid's two ends a key holds still rather than
 * wrapping. Returns null for a key that is not navigation.
 */
export function calendarStep(
  model: CalendarModel,
  from: CalendarCell,
  key: string,
  ctrl = false,
): CalendarCell | null {
  const { col, row } = from
  const last = model.weeks.length - 1
  let next: CalendarCell
  switch (key) {
    case 'ArrowRight':
      next = { col: Math.min(last, col + 1), row }
      break
    case 'ArrowLeft':
      next = { col: Math.max(0, col - 1), row }
      break
    case 'ArrowDown':
      if (row < 6) next = { col, row: row + 1 }
      else if (col < last) next = { col: col + 1, row: 0 }
      else next = from
      break
    case 'ArrowUp':
      if (row > 0) next = { col, row: row - 1 }
      else if (col > 0) next = { col: col - 1, row: 6 }
      else next = from
      break
    case 'Home':
      next = ctrl ? { col: 0, row: 0 } : { col: 0, row }
      break
    case 'End':
      next = ctrl ? model.today : { col: last, row }
      break
    case 'PageUp':
      next = { col: Math.max(0, col - 4), row }
      break
    case 'PageDown':
      next = { col: Math.min(last, col + 4), row }
      break
    default:
      return null
  }
  const day = model.weeks[next.col]?.days[next.row]
  return day && !day.future ? next : model.today
}
