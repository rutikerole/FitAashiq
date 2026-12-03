// Recipe maths for Khana's food data (ADR-032). Pure and deterministic: a recipe of raw ingredient
// grams, an oil/ghee line at three levels and a salt line becomes a cooked dish with per-100 g
// nutrients, an oil range and household portions. The build script (scripts/food/) runs this once
// over our own recipes; the app can run the same maths for "Ghar ki Rasoi" recipes on the phone.
//
// Method (R1 §6.3, FNDDS's own rule): energy and macros are conserved through cooking; only water
// changes. So a dish's nutrients are the sum of its raw ingredients, divided by its cooked weight.
// Fat changes are modelled by the explicit oil line, never hidden in a yield.
import type { DietTag, FoodItem, Nutrients, Portion, PortionUnit } from './types.ts'

/** Household volumes in ml. Katori: ICMR-NIN DGI 2024 "1 cup/Katori = 200ml"; glass: DGI's
 * "eight glasses (approximately two litres)"; tbsp 15 / tsp 5 ml (DGI); chai cup 150 ml and the
 * big bowl 350 ml are our own standards (R1 §5.7). All are editable by the person. */
export const ML = {
  katori: 200,
  chhotiKatori: 155,
  badiKatori: 360,
  glass: 250,
  cup: 150,
  bowl: 350,
  tbsp: 15,
  tsp: 5,
} as const

/** Roti sizes by the atta in them (Sharma & Chadha 2020: the common chapati uses 30 g flour). */
export const ROTI_ATTA = { chhoti: 20, medium: 30, badi: 40 } as const

/**
 * Cooked ÷ raw weight. Every factor is a solids balance on a USDA or CoFID raw/cooked pair,
 * (100 − water raw) ÷ (100 − water cooked), checked against the source files by
 * `scripts/food/build.ts` (it fails if one drifts by more than 1%) and recorded with the pair in
 * `src/modules/diet/data/yields.json`. These are drained, boiled yields: wet dishes (dal, curry)
 * get their weight from the recipe's own water instead.
 */
export const YIELD = {
  /** White rice, boiled: USDA SR 169756 raw → 169757 cooked, unenriched. */
  rice: 2.8,
  /** Brown rice: USDA SR 169703 → 169704. */
  brownRice: 2.97,
  /** Kabuli chana: USDA SR 173756 → 173757. */
  chickpea: 2.32,
  /** Rajma: USDA SR 173744 → 175194. */
  rajma: 2.67,
  /** Whole moong: USDA SR 174256 → 174257. */
  moong: 3.33,
  /** Whole masoor / lentils: USDA SR 172420 → 172421. */
  lentil: 3.02,
  /** Whole urad: USDA SR 174259 → 172427. */
  urad: 3.24,
  /** Lobia: USDA SR 173758 → 173759. */
  lobia: 2.94,
  /** Moth: USDA SR 172425 → 172426. */
  moth: 2.94,
  /** Soybeans (stand-in for soaked soya chunks): USDA SR 174270 → 174271. */
  soy: 2.44,
  /** Pasta / sevai: USDA SR 168927 → 168928. */
  pasta: 2.38,
  /** Oats cooked in water: USDA SR 173904 → 173905. */
  oats: 5.44,
  /** Daliya (bulgur): USDA SR 170688 → 170287. */
  daliya: 4.09,
  /** Millet: USDA SR 169702 → 168871. */
  millet: 3.18,
  /** Potato, boiled in skin: USDA SR 170026 → 170438. */
  potato: 0.9,
  /** Chicken breast, braised: USDA SR 171077 → 171140. */
  chickenBreast: 0.75,
  /** Chicken meat, stewed: USDA SR 171052 → 171451. */
  chicken: 0.74,
  /** Goat meat, roasted: USDA SR 175303 → 175304. */
  mutton: 0.76,
  /** Egg, hard-boiled: USDA SR 171287 → 173424. */
  egg: 0.94,
  /** Chapati, made without fat: CoFID 11-895 flour (11.2% water) → 11-459 (45.8%). */
  roti: 1.64,
} as const

export type YieldName = keyof typeof YIELD

/**
 * FitAashiq's own estimates, used only where no USDA or CoFID raw/cooked pair exists. Each is a
 * judgement to replace with a measured value after the kitchen weighing session (R1 §6.7).
 */
export const ESTIMATE = {
  /** A tandoor roti is drier than a tawa roti (CoFID-derived ×1.64). */
  tandoorRoti: 1.5,
  /** Grated vegetable inside a stuffed paratha loses some water on the tawa. */
  gratedVeg: 0.85,
  /** Grated radish squeezed before stuffing (mooli paratha). */
  squeezedVeg: 0.75,
  /** Gourd boiled and squeezed for raita. */
  boiledGourd: 0.9,
  /** A dahi marinade dries to about half its weight on a grill or in a tandoor. */
  marinade: 0.5,
  /** A lean fish fillet grilled (lean fish holds less fat to lose than chicken). */
  leanFish: 0.8,
} as const

/** One raw ingredient line: id, raw grams, and an optional cooking yield for that line alone. */
export interface RecipeLine {
  id: string
  g: number
  /** The line's cooked ÷ raw weight (a YIELD factor). Leave out when it stays the same. */
  y?: number
}

/** A portion before the dish's cooked weight is known. */
export type PortionSpec =
  | { u: 'katori' | 'glass' | 'cup' | 'bowl' | 'tbsp' | 'tsp'; d: number; label?: string } // by volume × density
  | { u: PortionUnit; g: number; label: string } // fixed grams
  | { u: PortionUnit; of: number; label: string } // a share of the cooked batch (1 of n pieces)

export interface Recipe {
  id: string
  name: string
  aliases: string[]
  /** Raw ingredients, fat and salt excluded. */
  lines: RecipeLine[]
  /** The oil/ghee line in grams for the batch, at kam / normal / zyada. For fried food this is
   * the oil ABSORBED, never the oil in the kadhai. */
  fat?: { id: string; low: number; normal: number; high: number }
  /** Salt in grams for the batch (no macros; it only adds weight). */
  salt?: number
  /** Water added, in grams. */
  water?: number
  /** Share of (ingredients + water) lost as steam, 0–0.9. */
  evap?: number
  /** The cooked batch weight at normal oil, when it is measured rather than computed. */
  cooked?: number
  portions: PortionSpec[]
  /** How the recipe was formed (shipped in the source, not in the JSON). */
  note: string
  state?: 'raw' | 'cooked'
  /** Patterns the ingredients allow but custom does not (e.g. a dish with haldi on a vrat). */
  notTags?: DietTag[]
  /** 'proxy' when the dish stands in for something we could not compose honestly. */
  source?: 'ghar' | 'proxy'
  /** 'ingredient' for a composed staple people cook with (toned milk, khoya). Default 'dish'. */
  kind?: 'ingredient' | 'dish'
}

const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
const KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fibre'] as const

function add(total: Nutrients, per100: Nutrients, grams: number): Nutrients {
  const out = { ...total }
  for (const k of KEYS) out[k] += (per100[k] * grams) / 100
  return out
}

function scale(n: Nutrients, f: number): Nutrients {
  const out = { ...n }
  for (const k of KEYS) out[k] = n[k] * f
  return out
}

/** Energy to the nearest kcal, macros to 0.1 g, never negative. */
export function roundNutrients(n: Nutrients): Nutrients {
  const r = (x: number, p: number) => Math.max(0, Math.round(x * p) / p)
  return {
    kcal: r(n.kcal, 1),
    protein: r(n.protein, 10),
    carbs: r(n.carbs, 10),
    fat: r(n.fat, 10),
    fibre: r(n.fibre, 10),
  }
}

/** Atwater check value: 4 kcal/g protein and available carbohydrate, 9 fat, 2 fibre. */
export function atwater(n: Nutrients): number {
  return 4 * n.protein + 4 * n.carbs + 9 * n.fat + 2 * n.fibre
}

export type Lookup = (id: string) => FoodItem | undefined

function need(lookup: Lookup, id: string, recipe: string): FoodItem {
  const food = lookup(id)
  if (!food) throw new Error(`${recipe}: unknown ingredient ${id}`)
  return food
}

/** Cooked weight of the batch at a given amount of fat. */
export function cookedWeight(recipe: Recipe, fatG: number): number {
  const normalFat = recipe.fat?.normal ?? 0
  if (recipe.cooked !== undefined) return recipe.cooked + (fatG - normalFat)
  const wet = recipe.lines.reduce((s, l) => s + l.g * (l.y ?? 1), 0) + (recipe.water ?? 0)
  return wet * (1 - (recipe.evap ?? 0)) + fatG + (recipe.salt ?? 0)
}

/** Total nutrients in the batch (raw sums are conserved through cooking). */
export function batchNutrients(recipe: Recipe, lookup: Lookup, fatG: number): Nutrients {
  let total = ZERO
  for (const l of recipe.lines) total = add(total, need(lookup, l.id, recipe.id).per100, l.g)
  if (recipe.fat) total = add(total, need(lookup, recipe.fat.id, recipe.id).per100, fatG)
  return total
}

/** Per 100 g as eaten at a given amount of fat. */
export function per100At(recipe: Recipe, lookup: Lookup, fatG: number): Nutrients {
  const cooked = cookedWeight(recipe, fatG)
  if (!(cooked > 0)) throw new Error(`${recipe.id}: cooked weight must be positive`)
  return scale(batchNutrients(recipe, lookup, fatG), 100 / cooked)
}

/** The grams in one portion. */
export function portionGrams(spec: PortionSpec, cookedG: number): number {
  if ('d' in spec) return ML[spec.u] * spec.d
  if ('of' in spec) return cookedG / spec.of
  return spec.g
}

const VOLUME_LABEL: Record<'katori' | 'glass' | 'cup' | 'bowl' | 'tbsp' | 'tsp', string> = {
  katori: `1 katori (${ML.katori} ml)`,
  glass: `1 glass (${ML.glass} ml)`,
  cup: `1 cup (${ML.cup} ml)`,
  bowl: `1 bowl (${ML.bowl} ml)`,
  tbsp: '1 tbsp (bada chammach)',
  tsp: '1 tsp (chhota chammach)',
}

export function toPortion(spec: PortionSpec, cookedG: number): Portion {
  const grams = Math.round(portionGrams(spec, cookedG))
  if (grams <= 0) throw new Error(`portion ${spec.u} has no weight`)
  const label = spec.label ?? ('d' in spec ? VOLUME_LABEL[spec.u] : spec.u)
  return { unit: spec.u, grams, label }
}

/** The diet patterns a dish fits: those every ingredient fits, less any custom excludes. */
export function dishTags(foods: FoodItem[], notTags: DietTag[] = []): DietTag[] {
  const all: DietTag[] = ['veg', 'egg', 'nonveg', 'vegan', 'jain', 'vrat']
  return all.filter((t) => !notTags.includes(t) && foods.every((f) => f.tags.includes(t)))
}

/** A recipe → a shippable dish. */
export function compose(recipe: Recipe, lookup: Lookup): FoodItem {
  if (recipe.lines.length === 0) throw new Error(`${recipe.id}: no ingredients`)
  for (const l of recipe.lines)
    if (!(l.g > 0) || (l.y !== undefined && !(l.y > 0)))
      throw new Error(`${recipe.id}: ${l.id} needs positive grams and yield`)
  const evap = recipe.evap ?? 0
  if (evap < 0 || evap > 0.9) throw new Error(`${recipe.id}: evap out of range`)
  const fat = recipe.fat
  if (fat && !(fat.low >= 0 && fat.low <= fat.normal && fat.normal <= fat.high))
    throw new Error(`${recipe.id}: oil levels must rise low ≤ normal ≤ high`)
  const normalFat = fat?.normal ?? 0
  const cooked = cookedWeight(recipe, normalFat)
  const foods = recipe.lines.map((l) => need(lookup, l.id, recipe.id))
  if (fat) foods.push(need(lookup, fat.id, recipe.id))
  const item: FoodItem = {
    id: recipe.id,
    name: recipe.name,
    aliases: recipe.aliases,
    kind: recipe.kind ?? 'dish',
    state: recipe.state ?? 'cooked',
    tags: dishTags(foods, recipe.notTags),
    per100: roundNutrients(per100At(recipe, lookup, normalFat)),
    portions: recipe.portions.map((p) => toPortion(p, cooked)),
    source: recipe.source ?? 'ghar',
    refs: [`ghar:${recipe.id}`],
  }
  if (fat && fat.high > fat.low)
    item.oil = {
      low: roundNutrients(per100At(recipe, lookup, fat.low)),
      high: roundNutrients(per100At(recipe, lookup, fat.high)),
    }
  return item
}

/** Nutrients in a portion of a food: the snapshot a log stores. */
export function nutrientsFor(per100: Nutrients, grams: number): Nutrients {
  return scale(per100, grams / 100)
}

/** The person's own kitchen ("Meri katori, meri roti"). */
export interface Calibration {
  katoriMl?: number
  rotiAttaG?: number
}

/** A standard portion resized to the person's katori or roti. Other units are unchanged. */
export function calibrate(portion: Portion, cal: Calibration): Portion {
  if (portion.unit === 'katori' && cal.katoriMl && cal.katoriMl > 0)
    return {
      ...portion,
      grams: Math.round((portion.grams * cal.katoriMl) / ML.katori),
      label: `1 katori (${cal.katoriMl} ml)`,
    }
  if (portion.unit === 'roti' && cal.rotiAttaG && cal.rotiAttaG > 0)
    return {
      ...portion,
      grams: Math.round((portion.grams * cal.rotiAttaG) / ROTI_ATTA.medium),
      label: `1 roti (${cal.rotiAttaG} g atta)`,
    }
  return portion
}

/** Grams of cooked roti from grams of atta, by the CoFID chapati moisture balance. */
export function rotiGrams(attaG: number, fatG = 0): number {
  return attaG * YIELD.roti + fatG
}
