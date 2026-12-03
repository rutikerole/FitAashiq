// A small shorthand for writing Khana's recipes (ADR-032). Every recipe is our own: raw grams for
// one batch, the oil/ghee line at kam / normal / zyada, salt, water and steam loss, household
// portions, and a one-line note on how it was formed. None is copied from a cookbook, INDB or a
// blog. Densities (g per ml) for katori portions are our estimates until the kitchen weighing
// session (R1 §6.7): thin dal and curries ≈ 1.0, gravy sabzi ≈ 0.9, dry sabzi ≈ 0.65, cooked rice
// 0.67 (USDA SR 169757: 1 cup = 158 g), poha and upma ≈ 0.6.
import type { PortionSpec, Recipe } from '../../../core/diet/compose.ts'
import type { DietTag, PortionUnit } from '../../../core/diet/types.ts'

/** id → raw grams, or [raw grams, yield factor] for a line that is boiled and drained. */
export type Lines = Record<string, number | [number, number]>

export interface Opts {
  /** [fat id, kam, normal, zyada] grams for the batch. For fried food: oil ABSORBED. */
  fat?: [string, number, number, number]
  salt?: number
  water?: number
  evap?: number
  cooked?: number
  p: PortionSpec[]
  /** How the recipe was formed. */
  n: string
  not?: DietTag[]
  state?: 'raw' | 'cooked'
  proxy?: true
  kind?: 'ingredient' | 'dish'
}

export function R(id: string, name: string, aliases: string, lines: Lines, o: Opts): Recipe {
  const recipe: Recipe = {
    id,
    name,
    aliases: aliases
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
    lines: Object.entries(lines).map(([lid, v]) =>
      typeof v === 'number' ? { id: lid, g: v } : { id: lid, g: v[0], y: v[1] },
    ),
    portions: o.p,
    note: o.n,
  }
  if (o.fat) {
    const [fid, low, normal, high] = o.fat
    recipe.fat = { id: fid, low, normal, high }
  }
  if (o.salt !== undefined) recipe.salt = o.salt
  if (o.water !== undefined) recipe.water = o.water
  if (o.evap !== undefined) recipe.evap = o.evap
  if (o.cooked !== undefined) recipe.cooked = o.cooked
  if (o.not) recipe.notTags = o.not
  if (o.state) recipe.state = o.state
  if (o.proxy) recipe.source = 'proxy'
  if (o.kind) recipe.kind = o.kind
  return recipe
}

// Portions.
export const kat = (d: number, label?: string): PortionSpec =>
  label ? { u: 'katori', d, label } : { u: 'katori', d }
export const glass = (d = 1.03): PortionSpec => ({ u: 'glass', d })
export const cup = (d = 1.03): PortionSpec => ({ u: 'cup', d })
export const bowl = (d: number): PortionSpec => ({ u: 'bowl', d })
export const tbsp = (d: number): PortionSpec => ({ u: 'tbsp', d })
/** One of n equal pieces of the batch. */
export const pc = (of: number, label: string, u: PortionUnit = 'piece'): PortionSpec => ({
  u,
  of,
  label,
})
/** A fixed weight in grams. */
export const gm = (g: number, label: string, u: PortionUnit = 'plate'): PortionSpec => ({
  u,
  g,
  label,
})
export const plate = (g: number, label = '1 plate'): PortionSpec => ({ u: 'plate', g, label })

/** A roti batch is one roti of `atta` grams; the other sizes scale by atta (20 / 30 / 40 g). */
export function rotiSizes(atta: number, word = 'roti'): PortionSpec[] {
  const sizes = [
    [atta, `1 ${word} (${atta} g atta)`],
    ...[20, 30, 40]
      .filter((a) => a !== atta)
      .map((a) => [a, `1 ${a < atta ? 'chhoti' : 'badi'} ${word} (${a} g atta)`]),
  ] as [number, string][]
  return sizes.map(([a, label]) => ({ u: 'roti', of: atta / a, label }))
}

// Spice and base shorthands (grams).
export const TADKA = { jeera: 1, haldi: 1, 'mirch-powder': 1 }
export const MASALA = { haldi: 1, 'mirch-powder': 1.5, 'dhaniya-powder': 2, 'garam-masala': 1 }
/** Onion-tomato masala for a 4-serving pot, scaled by k. */
export function base(k = 1): Lines {
  return {
    onion: 60 * k,
    tomato: 80 * k,
    ginger: 5 * k,
    garlic: 6 * k,
    'green-chilli': 3 * k,
  }
}
/** The Jain base: tomato and chilli, no onion, garlic or ginger. */
export function jainBase(k = 1): Lines {
  return { tomato: 100 * k, 'green-chilli': 3 * k }
}
