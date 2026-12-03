// "Kami kaise poori ho?" (R3 §3.4, R2 §2.6): gap-closing protein ideas. The person's own foods
// first, then budget staples that fit their pattern and today's day type. Phrased as a portion
// plus approximate protein ("Ek katori Dahi = ≈ 6 g protein"); servings only for under-18s; none
// where a mode forbids them. A supplement is never suggested unless the person logged it, and
// never to anyone the supplement rule excludes.
import { addDays, dayKey } from '../dates.ts'
import { DAY_TYPES, fitsDay } from './daytypes.ts'
import type { DayTypeKind, DietPattern, FastTradition, FoodLog, NumbersMode } from './model.ts'
import { isSupplement, type DietGate } from './safety.ts'
import type { Source } from './search.ts'
import type { FoodItem, PortionUnit } from './types.ts'

/** Budget-friendly staples by food id, cheapest first (R2 §2.6; DIET_BRIEF decision 9). */
export const STAPLES: readonly { id: string; cheap: boolean }[] = [
  { id: 'dal-toor-tadka', cheap: true },
  { id: 'dal-moong', cheap: true },
  { id: 'dahi', cheap: true },
  { id: 'bhuna-chana', cheap: true },
  { id: 'soya-chunks', cheap: true },
  { id: 'anda-ubla', cheap: true },
  { id: 'moongphali', cheap: true },
  { id: 'doodh', cheap: true },
  { id: 'rajma', cheap: true },
  { id: 'chole', cheap: true },
  { id: 'paneer', cheap: false },
  { id: 'paneer-bhurji', cheap: false },
  { id: 'makhana', cheap: false },
  { id: 'chicken-curry', cheap: false },
]

export const SUGGEST = { fromHour: 16, historyDays: 30, minProtein: 3, options: 3 } as const

export interface SuggestedItem {
  ref: string
  food: FoodItem
  qty: number
  unit: PortionUnit
  grams: number
  /** "Ek katori Dahi". */
  label: string
  /** Approximate protein for the portion; null where only servings may be shown. */
  protein: number | null
}

export interface Suggestion {
  items: SuggestedItem[]
  protein: number | null
  text: string
  reason: { id: 'yours'; count: number } | { id: 'staple'; cheap: boolean }
}

export interface SuggestInput {
  /** Protein still to go to the bottom of the band, in grams. */
  gap: number
  foods: readonly Source[]
  logs: readonly FoodLog[]
  pattern: DietPattern
  gate: DietGate
  numbersMode: NumbersMode
  dayKind: DayTypeKind
  tradition?: FastTradition
  now: number
  /** The person tapped "Kami kaise poori ho?" themselves. */
  asked?: boolean
}

interface Candidate {
  item: SuggestedItem
  rawProtein: number
  own: number
  cheap: boolean
}

const QTY_WORD: Record<number, string> = {
  0.5: 'Aadha',
  1: 'Ek',
  1.5: 'Dedh',
  2: 'Do',
  2.5: 'Dhai',
  3: 'Teen',
}
const UNIT_WORD: Partial<Record<PortionUnit, string>> = {
  katori: 'katori',
  roti: 'roti',
  glass: 'glass',
  cup: 'cup',
  tbsp: 'chammach',
  tsp: 'chhota chammach',
  handful: 'mutthi',
  plate: 'plate',
  slice: 'slice',
  scoop: 'scoop',
  bowl: 'bowl',
}

export function portionLabel(qty: number, unit: PortionUnit, name: string): string {
  if (unit === 'g' || unit === 'ml') return `${String(qty)} ${unit} ${name}`
  const q = QTY_WORD[qty] ?? String(qty)
  const u = UNIT_WORD[unit]
  return u ? `${q} ${u} ${name}` : `${q} ${name}`
}

/** Why no suggestions are shown, or null when they may be. */
export function suggestionsBlocked(input: SuggestInput): string | null {
  if (!input.gate.allow.suggestions) return `mode_${input.gate.mode}`
  if (input.numbersMode === 'no_numbers') return 'no_numbers'
  const rule = DAY_TYPES[input.dayKind].suggestions
  if (rule === 'never') return `day_${input.dayKind}`
  if (rule === 'asked' && !input.asked) return 'not_asked'
  if (!input.asked && new Date(input.now).getHours() < SUGGEST.fromHour) return 'too_early'
  if (input.gap <= 0) return 'no_gap'
  return null
}

export function suggestProtein(input: SuggestInput): Suggestion[] {
  if (suggestionsBlocked(input) !== null) return []
  const servingsOnly = input.gate.show.protein !== 'grams'
  const byRef = new Map(input.foods.map((s) => [s.ref, s.food]))
  const fits = (f: FoodItem) =>
    f.tags.includes(input.pattern) && fitsDay(f, input.dayKind, input.tradition)

  // The person's own foods: logged in the last 30 days, at the portion they usually eat.
  const since = dayKey(addDays(input.now, -SUGGEST.historyDays))
  const own = new Map<string, { count: number; last: FoodLog }>()
  for (const l of input.logs) {
    if (l.planned || l.day < since || !byRef.has(l.foodRef)) continue
    const o = own.get(l.foodRef)
    if (!o) own.set(l.foodRef, { count: 1, last: l })
    else {
      o.count++
      if (l.at > o.last.at) o.last = l
    }
  }
  const candidates: Candidate[] = []
  const make = (ref: string, food: FoodItem, qty: number, unit: PortionUnit, grams: number) => {
    const p = (food.per100.protein * grams) / 100
    return {
      item: {
        ref,
        food,
        qty,
        unit,
        grams,
        label: portionLabel(qty, unit, food.name),
        protein: servingsOnly ? null : Math.round(p),
      },
      rawProtein: p,
    }
  }
  for (const [ref, o] of own) {
    const food = byRef.get(ref)
    if (!food || !fits(food)) continue
    if (isSupplement(food) && !input.gate.allow.supplements) continue
    const c = make(ref, food, o.last.qty, o.last.unit, o.last.grams)
    if (c.rawProtein >= SUGGEST.minProtein) candidates.push({ ...c, own: o.count, cheap: false })
  }
  for (const s of STAPLES) {
    const ref = `food:${s.id}`
    const food = byRef.get(ref)
    const portion = food?.portions[0]
    if (!food || !portion || own.has(ref) || !fits(food) || isSupplement(food)) continue
    const c = make(ref, food, 1, portion.unit, portion.grams)
    if (c.rawProtein >= SUGGEST.minProtein) candidates.push({ ...c, own: 0, cheap: s.cheap })
  }
  candidates.sort(
    (a, b) =>
      Number(b.own > 0) - Number(a.own > 0) ||
      (a.own > 0
        ? b.rawProtein - a.rawProtein || b.own - a.own
        : Number(b.cheap) - Number(a.cheap)) ||
      b.rawProtein - a.rawProtein ||
      (a.item.ref < b.item.ref ? -1 : 1),
  )

  // Each option leads with one candidate; a lead short of the gap takes the partner that lands
  // closest to it.
  const options: Suggestion[] = []
  for (const lead of candidates.slice(0, SUGGEST.options)) {
    const parts = [lead]
    if (lead.rawProtein < input.gap) {
      const partner = candidates
        .filter((c) => c !== lead)
        .slice(0, 6)
        .reduce<Candidate | null>((best, c) => {
          const miss = (x: Candidate) => Math.abs(lead.rawProtein + x.rawProtein - input.gap)
          return best === null || miss(c) < miss(best) ? c : best
        }, null)
      if (partner) parts.push(partner)
    }
    const total = Math.round(parts.reduce((s, c) => s + c.rawProtein, 0))
    const text = parts
      .map((c) =>
        servingsOnly ? c.item.label : `${c.item.label} = ≈ ${String(c.item.protein)} g protein`,
      )
      .join(' + ')
    options.push({
      items: parts.map((c) => c.item),
      protein: servingsOnly ? null : total,
      text,
      reason: lead.own > 0 ? { id: 'yours', count: lead.own } : { id: 'staple', cheap: lead.cheap },
    })
  }
  return options
}
