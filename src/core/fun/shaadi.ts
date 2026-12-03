// "Aashiq weds Barbell" (ADR-027, ADR-029): the shaadi card's facts, derived and nothing else.
// Every number is one the app already shows: the dates are the Lifetime card's "Dates", the
// baraat is its lifetime total, written by the same bigNumber. The card never carries a name.
import type { Lifetime } from '../stats/digest.ts'
import { bigNumber } from '../stats/format.ts'
import { KG_PER_LB, type Units } from '../units.ts'

/** Saat Janam, the last Rishta level. */
export const SHAADI_LEVEL = 7

/**
 * The first anniversary of the first date: the same day a year later, in local time (a first
 * date on 29 February has its anniversary on 1 March).
 */
export function anniversaryOf(firstAt: number): number {
  const d = new Date(firstAt)
  const next = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate())
  // 29 Feb → 1 Mar when the next year has no 29 February (Date rolls it over by itself).
  return next.getTime()
}

export type ShaadiReason = 'saat_janam' | 'anniversary'

/**
 * Why the shaadi card is offered, or null when it isn't: at Saat Janam, or once a year has
 * passed since the first date (`firstAt`: the first finished workout's start).
 */
export function shaadiReason(
  level: number,
  firstAt: number | null,
  now: number,
): ShaadiReason | null {
  if (level >= SHAADI_LEVEL) return 'saat_janam'
  if (firstAt !== null && now >= anniversaryOf(firstAt)) return 'anniversary'
  return null
}

export interface ShaadiFacts {
  /** "414": finished workouts, as the Lifetime card counts them. */
  dates: string
  /** "dates" or "date". */
  datesWord: string
  /** "57.2 lakh kg", "1.2M lb" or "1.4 lakh reps" (bodyweight training lifts no kg). */
  baraat: string
}

/** The card's numbers, from the Progress screen's lifetime totals. */
export function shaadiFacts(lifetime: Lifetime, units: Units): ShaadiFacts {
  // As the Lifetime card writes its big number: Indian grouping for metric, western otherwise;
  // its "Dates" always in Indian grouping.
  const byReps = lifetime.kg <= 0
  const metric = units === 'metric'
  const baraat = byReps
    ? `${bigNumber(lifetime.reps, metric ? 'indian' : 'western')} reps`
    : metric
      ? `${bigNumber(lifetime.kg)} kg`
      : `${bigNumber(lifetime.kg / KG_PER_LB, 'western')} lb`
  return {
    dates: bigNumber(lifetime.workouts),
    datesWord: lifetime.workouts === 1 ? 'date' : 'dates',
    baraat,
  }
}
