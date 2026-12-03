// "Abhi kya khaya?" (R3 §3.3a–c): the likely meal for this slot from the person's own history,
// "kal jaisa", and template suggestions. Deterministic, explainable, no ML; it never logs anything
// by itself. A meal is the set of entries logged in one slot on one day.
import { addDays, dayKey, daysBetween, parseDayKey } from '../dates.ts'
import { DAY_TYPES, dayTypeOf } from './daytypes.ts'
import type { DayType, FoodLog, MealSlot, MealTemplate } from './model.ts'
import type { PortionUnit } from './types.ts'

export const PREDICT = { days: 28, decay: 0.9, sameWeekday: 1.5, limit: 3 } as const
export const TEMPLATE_SUGGEST = { times: 3, days: 14, minItems: 2 } as const

export interface MealItem {
  foodRef: string
  name: string
  qty: number
  unit: PortionUnit
}

export type PredictReason =
  | { id: 'weekday'; count: number; weekday: number; slot: MealSlot }
  | { id: 'frequent'; count: number; days: number; slot: MealSlot }

export interface PredictedMeal {
  key: string
  /** As eaten the most recent time, each portion still editable. */
  items: MealItem[]
  score: number
  reason: PredictReason
}

/** A meal's identity: the foods in it, whatever the portions. */
export const mealKey = (refs: readonly string[]) => [...new Set(refs)].sort().join('+')

const itemOf = (l: FoodLog): MealItem => ({
  foodRef: l.foodRef,
  name: l.name,
  qty: l.qty,
  unit: l.unit,
})

interface Meal {
  day: string
  slot: MealSlot
  key: string
  logs: FoodLog[]
}

/** Confirmed, predictable logs grouped into meals (vague logs and ghosts are left out). */
function mealsOf(logs: readonly FoodLog[]): Meal[] {
  const by = new Map<string, Meal>()
  for (const l of logs) {
    if (l.planned || l.foodRef.startsWith('vague:')) continue
    const id = `${l.day}|${l.slot}`
    const m = by.get(id) ?? { day: l.day, slot: l.slot, key: '', logs: [] }
    m.logs.push(l)
    by.set(id, m)
  }
  for (const m of by.values()) {
    m.logs.sort((a, b) => a.at - b.at)
    m.key = mealKey(m.logs.map((l) => l.foodRef))
  }
  return [...by.values()]
}

const isFast = (day: string, rows: readonly DayType[]) => DAY_TYPES[dayTypeOf(day, rows).kind].fast

/**
 * The top meals for `slot` today. Each past meal in that slot in the last 28 days scores
 * 0.9^(days ago), ×1.5 on the same weekday. Fasting days predict only fasting days, and the
 * other way round.
 */
export function predictMeals(
  logs: readonly FoodLog[],
  now: number,
  slot: MealSlot,
  dayTypes: readonly DayType[] = [],
): PredictedMeal[] {
  const today = dayKey(now)
  const from = dayKey(addDays(now, -PREDICT.days))
  const fastToday = isFast(today, dayTypes)
  const weekday = new Date(now).getDay()
  const groups = new Map<string, { score: number; latest: Meal; meals: Meal[] }>()
  for (const m of mealsOf(logs)) {
    if (m.slot !== slot || m.day >= today || m.day < from) continue
    if (isFast(m.day, dayTypes) !== fastToday) continue
    const ago = daysBetween(parseDayKey(m.day), now)
    const same = new Date(parseDayKey(m.day)).getDay() === weekday
    const s = PREDICT.decay ** ago * (same ? PREDICT.sameWeekday : 1)
    const g = groups.get(m.key)
    if (!g) groups.set(m.key, { score: s, latest: m, meals: [m] })
    else {
      g.score += s
      g.meals.push(m)
      if (m.day > g.latest.day) g.latest = m
    }
  }
  return [...groups.entries()]
    .map(([key, g]) => ({
      key,
      items: g.latest.logs.map(itemOf),
      score: Math.round(g.score * 1000) / 1000,
      reason: reasonFor(g.meals, now, slot),
    }))
    .sort((a, b) => b.score - a.score || (a.key < b.key ? -1 : 1))
    .slice(0, PREDICT.limit)
}

function reasonFor(meals: readonly Meal[], now: number, slot: MealSlot): PredictReason {
  const weekday = new Date(now).getDay()
  const days = new Set(meals.map((m) => m.day))
  // The same weekday, every week in a row going back: "Pichhle 3 Mangalwar dopahar mein yahi".
  let streak = 0
  for (let w = 1; w * 7 <= PREDICT.days; w++) {
    if (!days.has(dayKey(addDays(now, -7 * w)))) break
    streak++
  }
  if (streak >= 2) return { id: 'weekday', count: streak, weekday, slot }
  const recent = meals.filter((m) => daysBetween(parseDayKey(m.day), now) <= 14).length
  return recent > 0
    ? { id: 'frequent', count: recent, days: 14, slot }
    : { id: 'frequent', count: meals.length, days: PREDICT.days, slot }
}

export const WEEKDAYS = [
  'Ravivar',
  'Somvar',
  'Mangalwar',
  'Budhwar',
  'Guruvar',
  'Shukravar',
  'Shanivar',
] as const
const SLOT_NAME: Record<MealSlot, string> = {
  nashta: 'nashte',
  dopahar: 'dopahar',
  shaam: 'shaam',
  raat: 'raat',
  sehri: 'sehri',
  iftar: 'iftar',
}

/** The small line under a prediction: the house rule of traceability, applied to a guess. */
export function reasonText(r: PredictReason): string {
  return r.id === 'weekday'
    ? `Pichhle ${r.count} ${WEEKDAYS[r.weekday] ?? ''} ${SLOT_NAME[r.slot]} mein yahi`
    : `Pichhle ${r.days} din mein ${r.count} baar, ${SLOT_NAME[r.slot]} mein`
}

/** "Kal jaisa": yesterday's slot (or whole day) to log again, portions editable. */
export function sameAsYesterday(
  logs: readonly FoodLog[],
  now: number,
  slot?: MealSlot,
): MealItem[] {
  const yesterday = dayKey(addDays(now, -1))
  return logs
    .filter((l) => l.day === yesterday && !l.planned && (slot === undefined || l.slot === slot))
    .sort((a, b) => a.at - b.at)
    .map(itemOf)
}

export interface TemplateSuggestion {
  key: string
  items: MealItem[]
  count: number
}

/**
 * "Yeh combo 3 baar khaya. Naam de dein?" A meal of 2+ foods eaten 3 times in 14 days, not yet a
 * template and not waved away before. Templates are never set up by hand first.
 */
export function suggestTemplates(
  logs: readonly FoodLog[],
  now: number,
  templates: readonly MealTemplate[],
  dismissed: readonly string[],
): TemplateSuggestion[] {
  const today = dayKey(now)
  const from = dayKey(addDays(now, -TEMPLATE_SUGGEST.days))
  const known = new Set([
    ...templates.map((t) => mealKey(t.items.map((i) => i.foodRef))),
    ...dismissed,
  ])
  const groups = new Map<string, Meal[]>()
  for (const m of mealsOf(logs)) {
    if (m.day <= from || m.day > today) continue
    if (new Set(m.logs.map((l) => l.foodRef)).size < TEMPLATE_SUGGEST.minItems) continue
    if (known.has(m.key)) continue
    groups.set(m.key, [...(groups.get(m.key) ?? []), m])
  }
  return [...groups.entries()]
    .filter(([, ms]) => ms.length >= TEMPLATE_SUGGEST.times)
    .map(([key, ms]) => {
      const latest = ms.reduce((a, b) => (b.day > a.day ? b : a))
      return { key, items: latest.logs.map(itemOf), count: ms.length }
    })
    .sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : 1))
}
