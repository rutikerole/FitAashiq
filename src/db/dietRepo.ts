// Diet reads and writes (ADR-033). Loaded only inside Khana, so none of it is in the initial
// download. Every write that adds several rows (a thali, "kal jaisa") is one transaction.
// Stored values are clamped to the import schema's limits, so an export always restores (ADR-024).
import { addDays, dayKey } from '../core/dates.ts'
import {
  DEFAULT_DIET_PROFILE,
  type CustomFood,
  type DayType,
  type DietProfile,
  type FastTradition,
  type FoodLog,
  type Recipe,
} from '../core/diet/model.ts'
import { learnSpelling } from '../core/diet/search.ts'
import { cleanText } from '../core/text.ts'
import { db as defaultDb, type AppDB } from './db.ts'
import { newId } from './repo.ts'

/** The schema's limits (importSchema.ts), applied on every write. */
export const DIET_LIMITS = { name: 80, qty: 100, grams: 5000 } as const

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
export const cleanName = (s: string) => cleanText(cleanText(s).slice(0, DIET_LIMITS.name))

// ---------- The diet profile ----------
export async function getDietProfile(d: AppDB = defaultDb): Promise<DietProfile> {
  const row = await d.dietProfile.get('me')
  if (!row) return DEFAULT_DIET_PROFILE
  const { id: _id, ...profile } = row
  return { ...DEFAULT_DIET_PROFILE, ...profile }
}

export async function updateDietProfile(
  patch: Partial<Omit<DietProfile, 'updatedAt'>>,
  d: AppDB = defaultDb,
  now = Date.now(),
): Promise<DietProfile> {
  return d.transaction('rw', [d.dietProfile], async () => {
    const next = { ...(await getDietProfile(d)), ...patch, updatedAt: now }
    await d.dietProfile.put({ ...next, id: 'me' })
    return next
  })
}

/** Remembers "panner → Paneer" on this device (R3 §3.3d). */
export async function learnFoodSpelling(
  text: string,
  foodRef: string,
  d: AppDB = defaultDb,
  now = Date.now(),
) {
  await d.transaction('rw', [d.dietProfile], async () => {
    const p = await getDietProfile(d)
    await updateDietProfile({ spellings: learnSpelling(p.spellings, text, foodRef) }, d, now)
  })
}

// ---------- Logs ----------
export type NewFoodLog = Omit<FoodLog, 'id' | 'at'>

function fit(entry: NewFoodLog, id: string, at: number): FoodLog {
  return {
    ...entry,
    id,
    at,
    name: cleanName(entry.name),
    qty: clamp(entry.qty, 0, DIET_LIMITS.qty),
    grams: clamp(entry.grams, 0, DIET_LIMITS.grams),
  }
}

export async function logFood(entry: NewFoodLog, d: AppDB = defaultDb, now = Date.now()) {
  const row = fit(entry, newId(), now)
  await d.foodLogs.add(row)
  return row
}

/** Several entries at once (a thali, "kal jaisa", a template): all or nothing. */
export async function logFoods(
  entries: readonly NewFoodLog[],
  d: AppDB = defaultDb,
  now = Date.now(),
) {
  const rows = entries.map((e, i) => fit(e, newId(), now + i))
  await d.foodLogs.bulkAdd(rows)
  return rows
}

export type FoodLogEdit = Partial<
  Pick<FoodLog, 'qty' | 'unit' | 'grams' | 'snapshot' | 'slot' | 'day' | 'planned'>
>

/** Changes an entry (a new portion comes with its new snapshot). Returns the row, or undefined. */
export async function updateFoodLog(id: string, edit: FoodLogEdit, d: AppDB = defaultDb) {
  return d.transaction('rw', [d.foodLogs], async () => {
    const row = await d.foodLogs.get(id)
    if (!row) return undefined
    const { id: _id, at, ...rest } = { ...row, ...edit }
    const next = fit(rest, id, at)
    if (edit.planned === false) delete next.planned // a confirmed ghost is an ordinary entry
    await d.foodLogs.put(next)
    return next
  })
}

/** Deletes an entry and hands it back, so "Undo" can put it back exactly. */
export async function deleteFoodLog(id: string, d: AppDB = defaultDb) {
  return d.transaction('rw', [d.foodLogs], async () => {
    const row = await d.foodLogs.get(id)
    if (row) await d.foodLogs.delete(id)
    return row
  })
}

export async function restoreFoodLog(row: FoodLog, d: AppDB = defaultDb) {
  await d.foodLogs.put(row)
}

export async function logsForDay(day: string, d: AppDB = defaultDb): Promise<FoodLog[]> {
  return (await d.foodLogs.where('day').equals(day).toArray()).sort((a, b) => a.at - b.at)
}

/** Logs from `from` to `to`, both local days, inclusive. */
export async function logsBetween(from: string, to: string, d: AppDB = defaultDb) {
  return (await d.foodLogs.where('day').between(from, to, true, true).toArray()).sort(
    (a, b) => a.at - b.at,
  )
}

export interface FoodUse {
  foodRef: string
  name: string
  count: number
  /** The latest entry: its portion is "the usual". */
  last: FoodLog
}

/** Each food logged in the last `days` days (confirmed, not vague), with count and latest. */
async function uses(days: number, d: AppDB, now: number): Promise<FoodUse[]> {
  const logs = await logsBetween(dayKey(addDays(now, -days)), dayKey(now), d)
  const by = new Map<string, FoodUse>()
  for (const l of logs) {
    if (l.planned || l.foodRef.startsWith('vague:')) continue
    const u = by.get(l.foodRef)
    if (!u) by.set(l.foodRef, { foodRef: l.foodRef, name: l.name, count: 1, last: l })
    else {
      u.count++
      if (l.at >= u.last.at) u.last = l
      u.name = u.last.name
    }
  }
  return [...by.values()]
}

/** "Tumhare favourites": most-logged first, then the most recent. */
export async function frequentFoods(limit = 10, d: AppDB = defaultDb, now = Date.now(), days = 30) {
  return (await uses(days, d, now))
    .sort((a, b) => b.count - a.count || b.last.at - a.last.at)
    .slice(0, limit)
}

export async function recentFoods(limit = 10, d: AppDB = defaultDb, now = Date.now(), days = 30) {
  return (await uses(days, d, now)).sort((a, b) => b.last.at - a.last.at).slice(0, limit)
}

// ---------- Recipes and "Packet se" foods ----------
export async function listRecipes(d: AppDB = defaultDb): Promise<Recipe[]> {
  return (await d.recipes.toArray()).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function saveRecipe(
  recipe: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  d: AppDB = defaultDb,
  now = Date.now(),
): Promise<Recipe> {
  return d.transaction('rw', [d.recipes], async () => {
    const id = recipe.id ?? newId()
    const had = await d.recipes.get(id)
    const name = cleanName(recipe.name)
    const row: Recipe = {
      ...recipe,
      id,
      name,
      cook: recipe.cook === null ? null : cleanName(recipe.cook) || null,
      food: { ...recipe.food, id, name },
      createdAt: had?.createdAt ?? now,
      updatedAt: now,
    }
    await d.recipes.put(row)
    return row
  })
}

export async function deleteRecipe(id: string, d: AppDB = defaultDb) {
  await d.recipes.delete(id)
}

export async function listCustomFoods(d: AppDB = defaultDb): Promise<CustomFood[]> {
  return (await d.customFoods.toArray()).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function saveCustomFood(
  food: Omit<CustomFood, 'id' | 'createdAt' | 'updatedAt' | 'source'> & { id?: string },
  d: AppDB = defaultDb,
  now = Date.now(),
): Promise<CustomFood> {
  return d.transaction('rw', [d.customFoods], async () => {
    const id = food.id ?? newId()
    const had = await d.customFoods.get(id)
    const row: CustomFood = {
      ...food,
      id,
      name: cleanName(food.name),
      source: 'packet',
      createdAt: had?.createdAt ?? now,
      updatedAt: now,
    }
    await d.customFoods.put(row)
    return row
  })
}

export async function deleteCustomFood(id: string, d: AppDB = defaultDb) {
  await d.customFoods.delete(id)
}

// ---------- Day types ----------
export async function getDayType(day: string, d: AppDB = defaultDb): Promise<DayType | undefined> {
  return d.dayTypes.get(day)
}

/** Sets a day's type; 'normal' removes the row (normal is the absence of a choice). */
export async function setDayType(
  day: string,
  kind: DayType['kind'] | 'normal',
  tradition?: FastTradition,
  d: AppDB = defaultDb,
  now = Date.now(),
) {
  if (kind === 'normal') await d.dayTypes.delete(day)
  else await d.dayTypes.put({ day, kind, ...(tradition ? { tradition } : {}), at: now })
}

/** A preset (Navratri, Ramadan, Paryushan) writes all its days at once. */
export async function setDayTypes(rows: readonly DayType[], d: AppDB = defaultDb) {
  await d.dayTypes.bulkPut([...rows])
}

export async function dayTypesBetween(from: string, to: string, d: AppDB = defaultDb) {
  return d.dayTypes.where('day').between(from, to, true, true).toArray()
}

// ---------- Water (optional counter, R2 §5) ----------
export const MAX_GLASSES = 40

export async function waterOn(day: string, d: AppDB = defaultDb): Promise<number> {
  return (await d.water.get(day))?.glasses ?? 0
}

/** Adds (or, with a negative step, removes) glasses on a day; never below 0. */
export async function addWater(day: string, step = 1, d: AppDB = defaultDb, now = Date.now()) {
  return d.transaction('rw', [d.water], async () => {
    const glasses = clamp((await waterOn(day, d)) + step, 0, MAX_GLASSES)
    if (glasses === 0) await d.water.delete(day)
    else await d.water.put({ day, glasses, at: now })
    return glasses
  })
}

/** Khana's own "delete my diet data": every diet table, nothing of the gym's. */
export async function deleteDietData(d: AppDB = defaultDb) {
  const tables = [d.dietProfile, d.foodLogs, d.recipes, d.customFoods, d.dayTypes, d.water]
  await d.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()))
  })
}
