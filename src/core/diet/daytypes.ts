// Day types (R2 §7.7, R3 §3.6): normal, vrat, roza, nirjala, sick, travel, shaadi and "aaj nahi
// gina". Always picked by the person and never inferred from what they log: a day with no row is
// normal, whatever was eaten. Any other day is left out of averages and checks, is never
// "missed", and nothing asks anyone to make up for it. There is no diet streak.
import { addDays, dayKey, parseDayKey } from '../dates.ts'
import type { DayType, DayTypeKind, FastTradition, FoodLog, MealSlot } from './model.ts'
import type { FoodItem } from './types.ts'

export interface DayTypeRules {
  /** Counted in averages, the low-intake check-in and weight-trend calibration. */
  counts: boolean
  /** Targets are shown (a fasting day shows a calm diya, no target). */
  targets: boolean
  /** Gap-closing suggestions: as usual, only when asked, or never. */
  suggestions: 'normal' | 'asked' | 'never'
  slots: readonly MealSlot[]
  /** Nirjala: no mention of water at all. */
  water: boolean
  /** Travel and shaadi: "Yaad nahi, bas likh do" is the default way to log. */
  vagueByDefault: boolean
  fast: boolean
}

export const NORMAL_SLOTS: readonly MealSlot[] = ['nashta', 'dopahar', 'shaam', 'raat']
/** Roza: Sehri, Iftar and Raat (R2 §7.7 rule 3). */
export const ROZA_SLOTS: readonly MealSlot[] = ['sehri', 'iftar', 'raat']

const base: DayTypeRules = {
  counts: false,
  targets: false,
  suggestions: 'never',
  slots: NORMAL_SLOTS,
  water: true,
  vagueByDefault: false,
  fast: false,
}

export const DAY_TYPES: Record<DayTypeKind, DayTypeRules> = {
  normal: { ...base, counts: true, targets: true, suggestions: 'normal' },
  vrat: { ...base, suggestions: 'asked', fast: true },
  roza: { ...base, suggestions: 'asked', slots: ROZA_SLOTS, fast: true },
  nirjala: { ...base, water: false, fast: true },
  sick: base,
  travel: { ...base, vagueByDefault: true },
  shaadi: { ...base, vagueByDefault: true },
  untracked: base,
}

export const DAY_TYPE_KINDS = Object.keys(DAY_TYPES) as DayTypeKind[]

/** The person's choice for a day, or 'normal' if they made none. Never guessed from logs. */
export function dayTypeOf(
  day: string,
  rows: readonly DayType[],
): DayType | { day: string; kind: 'normal' } {
  return rows.find((r) => r.day === day) ?? { day, kind: 'normal' }
}

/** The days that averages and checks leave out. */
export function excludedDays(rows: readonly DayType[]): Set<string> {
  return new Set(rows.filter((r) => !DAY_TYPES[r.kind].counts).map((r) => r.day))
}

/** Slots follow the clock: Nashta 05–11, Dopahar 11–16, Shaam 16–19:30, Raat after (R3 §3.3a). */
export function slotAt(ts: number, kind: DayTypeKind = 'normal'): MealSlot {
  const d = new Date(ts)
  const m = d.getHours() * 60 + d.getMinutes()
  if (kind === 'roza')
    return m >= 120 && m < 660 ? 'sehri' : m >= 660 && m < 1260 ? 'iftar' : 'raat'
  if (m >= 300 && m < 660) return 'nashta'
  if (m >= 660 && m < 960) return 'dopahar'
  if (m >= 960 && m < 1170) return 'shaam'
  return 'raat'
}

/**
 * Foods for a fasting day (R2 §7.7 rule 3). Vrat and Ekadashi lean on foods tagged 'vrat'
 * (sabudana, kuttu, singhara, makhana, dairy, fruit); other days take every food.
 */
export function fitsDay(food: FoodItem, kind: DayTypeKind, tradition?: FastTradition): boolean {
  if (kind === 'vrat' || tradition === 'ekadashi') return food.tags.includes('vrat')
  return true
}

// ---------- Totals and averages ----------
export interface DayTotals {
  /** Null when any entry's energy is unknown (a vague or protein-only log). */
  kcal: number | null
  protein: number
  /** Something was logged (a vague log counts: "Kuch toh mila"). */
  logged: boolean
}

/** A day's totals from its logs. Ghost ("Plan karo") entries don't count until confirmed. */
export function dayTotals(logs: readonly FoodLog[]): DayTotals {
  let kcal: number | null = 0
  let protein = 0
  let logged = false
  for (const l of logs) {
    if (l.planned) continue
    logged = true
    const t = l.snapshot.total
    if (!t || l.snapshot.proteinOnly) kcal = null
    else if (kcal !== null) kcal += t.kcal
    if (t) protein += t.protein
  }
  return { kcal: logged ? kcal : null, protein, logged }
}

export interface Average {
  protein: number | null
  kcal: number | null
  /** Normal days with something logged. */
  days: number
  /** Non-normal days left out, by kind, so the weekly report can count them neutrally. */
  setAside: Partial<Record<DayTypeKind, number>>
}

/**
 * Average over the given days, counting only normal days with something logged. Empty days are
 * just empty: they are not zero and not "missed".
 */
export function averageOf(
  days: readonly string[],
  logs: readonly FoodLog[],
  rows: readonly DayType[],
): Average {
  const setAside: Average['setAside'] = {}
  let protein = 0
  let kcal = 0
  let kcalDays = 0
  let n = 0
  for (const day of days) {
    const type = dayTypeOf(day, rows)
    if (type.kind !== 'normal') {
      setAside[type.kind] = (setAside[type.kind] ?? 0) + 1
      continue
    }
    const t = dayTotals(logs.filter((l) => l.day === day))
    if (!t.logged) continue
    n++
    protein += t.protein
    if (t.kcal !== null) {
      kcal += t.kcal
      kcalDays++
    }
  }
  return {
    protein: n ? protein / n : null,
    kcal: kcalDays ? kcal / kcalDays : null,
    days: n,
    setAside,
  }
}

/** The last `n` local days ending on `today`, oldest first. */
export function lastDays(today: string, n: number): string[] {
  const t = parseDayKey(today)
  return Array.from({ length: n }, (_, i) => dayKey(addDays(t, i - n + 1)))
}

// ---------- Multi-day presets (R2 §7.7 rule 1) ----------
export const PRESETS = {
  navratri: { kind: 'vrat', tradition: 'navratri', days: 9 },
  ramadan: { kind: 'roza', days: 30 },
  paryushan8: { kind: 'vrat', tradition: 'jain_upvas', days: 8 },
  paryushan10: { kind: 'vrat', tradition: 'jain_upvas', days: 10 },
} as const satisfies Record<
  string,
  { kind: Exclude<DayTypeKind, 'normal'>; tradition?: FastTradition; days: number }
>

/** The rows a preset writes, from its first day. The person can still change any one day. */
export function presetDays(start: string, preset: keyof typeof PRESETS, at: number): DayType[] {
  const p: { kind: Exclude<DayTypeKind, 'normal'>; tradition?: FastTradition; days: number } =
    PRESETS[preset]
  const t = parseDayKey(start)
  return Array.from({ length: p.days }, (_, i) => ({
    day: dayKey(addDays(t, i)),
    kind: p.kind,
    ...(p.tradition ? { tradition: p.tradition } : {}),
    at,
  }))
}
