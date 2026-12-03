// Shapes the diet engine and its storage share (ADR-033). Pure types and constants only: the
// Dexie schema in src/db imports these as types, so they cost the initial bundle nothing.
import type { FoodItem, FoodSource, Nutrients, PortionUnit } from './types.ts'

/** What the person chose to see (R2 §7.4). Protein only is the default for everyone. */
export type NumbersMode = 'protein_only' | 'full' | 'no_numbers'
/** The diet pattern, always chosen by the person and never guessed from what they log. */
export type DietPattern = 'veg' | 'egg' | 'nonveg' | 'vegan' | 'jain'
/** "Gym ke bahar din kaisa jaata hai?" (R2 §1.3). */
export type DayActivity = 'sitting' | 'on_feet' | 'physical'
export type TadkaLevel = 'low' | 'normal' | 'high'
/** NIN household katoris, in ml (DGI 2024 Annexure I). 200 is the standard. */
export const KATORI_SIZES = [115, 155, 200, 360] as const
export type KatoriMl = (typeof KATORI_SIZES)[number]

export type MealSlot = 'nashta' | 'dopahar' | 'shaam' | 'raat' | 'sehri' | 'iftar'

/** One trend adjustment the engine made or the person accepted, kept so "Kyun?" can show it. */
export interface TrendAdjustment {
  /** Local day it took effect, 'YYYY-MM-DD'. */
  day: string
  kcal: number
  reason: 'fast_loss' | 'fast_gain' | 'slow_loss' | 'slow_gain'
}

/** A meal the person named ("Mera nashta"): one tap logs every item. */
export interface MealTemplate {
  id: string
  name: string
  items: { foodRef: string; qty: number; unit: PortionUnit }[]
}

/** "panner" → the food the person picked after typing it (R3 §3.3d). Kept on the device. */
export interface LearnedSpelling {
  text: string
  foodRef: string
}

export interface DietProfile {
  enabled: boolean
  numbersMode: NumbersMode
  pattern: DietPattern
  /** Null until asked: the engine then falls back to training days alone (R2 §1.3). */
  activity: DayActivity | null
  breastfeeding: boolean
  /** Any yes on the 4-question diet screen. Only this flag is stored, never the answers. */
  doctorGuided: boolean
  /** When the diet screen was answered (epoch ms); null = not yet. */
  screenedAt: number | null
  katoriMl: KatoriMl
  /** Atta per roti, in grams (20 phulka / 30 normal / 40 badi, or the person's own weighing). */
  rotiAttaG: number
  waterOn: boolean
  tadka: TadkaLevel
  /** Opt-in: use weigh-ins to fine-tune the energy estimate after 3 weeks (R2 §1.6). */
  weightTrend: boolean
  adjustments: TrendAdjustment[]
  /** Numbers a doctor set, typed in by the person. Never adjusted by the engine (R2 §7.5). */
  customTarget: { kcal: number | null; protein: number | null } | null
  /** The low-intake check-in (R2 §7.4 rule 6): when it last asked. */
  checkInAskedAt: number | null
  /** "Break lo": diet logging paused until this time, nothing lost (R2 §7.4 rule 9). */
  pausedUntil: number | null
  templates: MealTemplate[]
  /** Template suggestions the person waved away, by meal key, so they are not offered again. */
  dismissedTemplates: string[]
  spellings: LearnedSpelling[]
  updatedAt: number
}

export const DEFAULT_DIET_PROFILE: DietProfile = {
  enabled: false,
  numbersMode: 'protein_only',
  pattern: 'veg',
  activity: null,
  breastfeeding: false,
  doctorGuided: false,
  screenedAt: null,
  katoriMl: 200,
  rotiAttaG: 30,
  waterOn: false,
  tadka: 'normal',
  weightTrend: false,
  adjustments: [],
  customTarget: null,
  checkInAskedAt: null,
  pausedUntil: null,
  templates: [],
  dismissedTemplates: [],
  spellings: [],
  updatedAt: 0,
}

/**
 * What a log points at, as `kind:id`:
 * - `food:` a built-in food;
 * - `custom:` a "Packet se" food;
 * - `recipe:` a Ghar ki Rasoi recipe;
 * - `quick:protein` "Sirf protein likho";
 * - `vague:halka|normal|bhaari` "Yaad nahi, bas likh do" (counts as logged, adds no numbers).
 */
export type FoodRefKind = 'food' | 'custom' | 'recipe' | 'quick' | 'vague'
export const foodRef = (kind: FoodRefKind, id: string) => `${kind}:${id}`
export function parseFoodRef(ref: string): { kind: FoodRefKind; id: string } | null {
  const m = /^(food|custom|recipe|quick|vague):([A-Za-z0-9_-]{1,64})$/.exec(ref)
  return m?.[1] && m[2] ? { kind: m[1] as FoodRefKind, id: m[2] } : null
}

/**
 * The nutrients a log was made with, frozen at log time, so a later food-data update never
 * rewrites history (DIET_BRIEF "Logs snapshot their nutrients").
 */
export interface LogSnapshot {
  /** Per 100 g as eaten, at the tadka level used; null for quick and vague logs. */
  per100: Nutrients | null
  /** What this entry counts for; null for a vague log. */
  total: Nutrients | null
  /** Totals at the low and high tadka levels, for the "tel ke hisaab se" range. */
  oil?: { low: Nutrients; high: Nutrients }
  source: FoodSource | null
  /** Only protein is known (a "Sirf protein" log): energy is not counted as zero, it is unknown. */
  proteinOnly?: boolean
}

export interface FoodLog {
  id: string
  /** Local 'YYYY-MM-DD'. */
  day: string
  slot: MealSlot
  foodRef: string
  /** The food's name when logged, so the entry still reads right if the food is later removed. */
  name: string
  qty: number
  unit: PortionUnit
  grams: number
  snapshot: LogSnapshot
  /** When it was logged (epoch ms). */
  at: number
  /** A "Plan karo" ghost entry: shown dotted, counted only once confirmed (R3 §3.4). */
  planned?: boolean
}

/** A "Packet se" food: the person's own, typed once from a label. */
export type CustomFood = FoodItem & { createdAt: number; updatedAt: number }

/** A Ghar ki Rasoi recipe: the ingredients as entered, and the food it computes to. */
export interface Recipe {
  id: string
  name: string
  /** "Kisne banaya?" Optional, and never assumed. */
  cook: string | null
  ingredients: { foodRef: string; name: string; grams: number }[]
  tadka: TadkaLevel
  consistency: 'patli' | 'normal' | 'gaadhi'
  /** Cooked weight of the whole pot, in grams. */
  yieldGrams: number
  /** The computed result (source 'ghar'): what logs and search use. */
  food: FoodItem
  createdAt: number
  updatedAt: number
}

/**
 * The day types (R2 §7.7, R3 §3.6). Picked by the person, never inferred. 'normal' is the absence
 * of a row. A day of any other type is left out of averages and checks.
 */
export type DayTypeKind =
  'normal' | 'vrat' | 'roza' | 'nirjala' | 'sick' | 'travel' | 'shaadi' | 'untracked'
/** An optional, neutral detail for a fast. Stored only if the person picks one. */
export type FastTradition = 'navratri' | 'ekadashi' | 'jain_upvas' | 'karva_chauth' | 'other'

export interface DayType {
  day: string
  kind: Exclude<DayTypeKind, 'normal'>
  tradition?: FastTradition
  at: number
}

/** The optional water counter (R2 §5): glasses on one local day. No target, no streak. */
export interface WaterDay {
  day: string
  glasses: number
  at: number
}

/** One step of an explanation: the rule's id, the inputs it used, and where the rule comes from. */
export interface Reason {
  id: string
  params: Record<string, number | string>
  cite?: string
}
