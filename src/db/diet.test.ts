// Khana storage (ADR-033): Dexie v3, the diet repo, and the diet section of backups.
import { Dexie } from 'dexie'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { addDays, dayKey } from '../core/dates.ts'
import { DEFAULT_DIET_PROFILE, type FoodLog } from '../core/diet/model.ts'
import { snapshotOf } from '../core/diet/parse.ts'
import { presetDays } from '../core/diet/daytypes.ts'
import { FOOD } from '../core/test/dietFoods.ts'
import { makeProfile } from '../core/test/fixtures.ts'
import { exportChecked, exportData, importBackup } from './backup.ts'
import { openDb, type AppDB } from './db.ts'
import {
  addWater,
  dayTypesBetween,
  deleteCustomFood,
  deleteDietData,
  deleteFoodLog,
  deleteRecipe,
  frequentFoods,
  getDayType,
  getDietProfile,
  learnFoodSpelling,
  listCustomFoods,
  listRecipes,
  logFood,
  logFoods,
  logsBetween,
  logsForDay,
  recentFoods,
  restoreFoodLog,
  saveCustomFood,
  saveRecipe,
  setDayType,
  setDayTypes,
  updateDietProfile,
  updateFoodLog,
  MAX_GLASSES,
  waterOn,
  type NewFoodLog,
} from './dietRepo.ts'
import {
  deleteAllData,
  finishSession,
  getActivePlan,
  logBodyweight,
  logSet,
  nextCopy,
  pauseWeek,
  saveProfileAndPlan,
  startSession,
} from './repo.ts'

let n = 0
const dbs: AppDB[] = []
function fresh(name = `diet-${String(++n)}-${String(Date.now())}`): AppDB {
  const d = openDb(name)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})

const T0 = new Date(2026, 10, 30, 13).getTime() // Monday 30 Nov 2026, 1 pm
const HOUR = 3_600_000
const today = dayKey(T0)

function entry(id: string, qty = 1, o: Partial<NewFoodLog> = {}): NewFoodLog {
  const food = FOOD(id)
  const p = food.portions[0]
  const grams = qty * (p?.grams ?? 100)
  return {
    day: today,
    slot: 'dopahar',
    foodRef: `food:${id}`,
    name: food.name,
    qty,
    unit: p?.unit ?? 'g',
    grams,
    snapshot: snapshotOf(food, grams),
    ...o,
  }
}

/** A gym history the way the app writes it: plan, two workouts, a weigh-in, a pause, a line. */
async function seedGym(d: AppDB) {
  await saveProfileAndPlan(makeProfile({ daysPerWeek: 2 }), d, T0 - 72 * HOUR)
  for (const at of [T0 - 70 * HOUR, T0 - 20 * HOUR]) {
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const s = await startSession({ plan, profile: makeProfile(), units: 'metric' }, d, at)
    for (const item of s.items.slice(0, 2))
      await logSet(s, item, { kg: 40, reps: 10, sec: null, rir: 2 }, 'work', d, at + 1000)
    await finishSession(s.id, d, at + HOUR)
  }
  await logBodyweight(74, d, T0)
  await pauseWeek('travel', d, T0)
  await nextCopy('workout_start', { name: 'Test', savage: false, sex: 'unspecified' }, d, 0)
}

async function seedDiet(d: AppDB) {
  await updateDietProfile(
    { enabled: true, pattern: 'egg', activity: 'on_feet', katoriMl: 155 },
    d,
    T0,
  )
  await logFoods([entry('roti', 2), entry('dal-toor-tadka', 1.5), entry('dahi')], d, T0)
  await logFood(
    entry('anda-ubla', 2, { slot: 'nashta', day: dayKey(T0 - 24 * HOUR) }),
    d,
    T0 - 24 * HOUR,
  )
  await saveRecipe(
    {
      name: 'Mummy ki dal',
      cook: 'Mummy',
      ingredients: [{ foodRef: 'food:dal-moong', name: 'Moong dal', grams: 200 }],
      tadka: 'normal',
      consistency: 'gaadhi',
      yieldGrams: 800,
      food: { ...FOOD('dal-moong'), id: 'x', source: 'ghar' },
    },
    d,
    T0,
  )
  await saveCustomFood({ ...FOOD('whey'), name: 'Packet whey' }, d, T0)
  await setDayType(dayKey(T0 - 48 * HOUR), 'vrat', 'ekadashi', d, T0)
  await addWater(today, 3, d, T0)
}

const DIET_TABLES = [
  'dietProfile',
  'foodLogs',
  'recipes',
  'customFoods',
  'dayTypes',
  'water',
] as const
const GYM_TABLES = [
  'profile',
  'settings',
  'plans',
  'sessions',
  'sets',
  'bodyweights',
  'copyState',
  'weekFlags',
] as const

/** The v1 + v2 schema exactly as the app shipped it before Khana. */
function openV2(name: string) {
  const v2 = new Dexie(name)
  v2.version(1).stores({
    profile: 'id',
    settings: 'id',
    plans: 'id, createdAt',
    sessions: 'id, status, startedAt, planId',
    sets: 'id, sessionId, [exerciseId+doneAt], doneAt',
    bodyweights: 'date',
    copyState: 'moment',
    weekFlags: 'week',
  })
  v2.version(2).stores({ weekFlags: 'week' })
  return v2
}

describe('Dexie v2 → v3 migration', () => {
  test('a real v2 database upgrades with every gym row untouched, and diet tables empty', async () => {
    // Real gym data, written by the app's own functions, copied row for row into a v2 database.
    const source = fresh()
    await seedGym(source)
    const rows = Object.fromEntries(
      await Promise.all(GYM_TABLES.map(async (t) => [t, await source.table(t).toArray()] as const)),
    ) as Record<(typeof GYM_TABLES)[number], unknown[]>
    expect(rows.sessions.length).toBe(2)
    expect(rows.sets.length).toBeGreaterThan(0)

    const name = `v2-${String(Date.now())}`
    const v2 = openV2(name)
    for (const t of GYM_TABLES) await v2.table(t).bulkPut(rows[t])
    // An old v1-shaped pause row that an old tab wrote: v3 must not touch it either (ADR-003).
    await v2.table('weekFlags').put({ week: new Date(2026, 9, 5).getTime(), reason: 'sick' })
    expect(v2.verno).toBe(2)
    v2.close()

    const v3 = fresh(name)
    await v3.open()
    expect(v3.verno).toBe(3)
    for (const t of GYM_TABLES.filter((x) => x !== 'weekFlags'))
      expect(await v3.table(t).toArray(), t).toEqual(rows[t])
    expect(await v3.weekFlags.toArray()).toEqual(
      expect.arrayContaining([
        ...(rows.weekFlags as object[]),
        { week: new Date(2026, 9, 5).getTime(), reason: 'sick' },
      ]),
    )
    for (const t of DIET_TABLES) expect(await v3[t].count(), t).toBe(0)

    // The gym keeps working on the upgraded database, and diet writes alongside it.
    const plan = await getActivePlan(v3)
    expect(plan?.id).toBe((rows.plans[0] as { id: string }).id)
    const s = await startSession(
      { plan: plan ?? (rows.plans[0] as never), profile: makeProfile(), units: 'metric' },
      v3,
      T0 + HOUR,
    )
    expect(s.status).toBe('active')
    await logFood(entry('roti'), v3, T0)
    expect(await v3.foodLogs.count()).toBe(1)
  })

  test('a v1 database goes straight to v3 (both upgrades run in order)', async () => {
    const name = `v1-${String(Date.now())}`
    const v1 = new Dexie(name)
    v1.version(1).stores({
      profile: 'id',
      settings: 'id',
      plans: 'id, createdAt',
      sessions: 'id, status, startedAt, planId',
      sets: 'id, sessionId, [exerciseId+doneAt], doneAt',
      bodyweights: 'date',
      copyState: 'moment',
      weekFlags: 'week',
    })
    await v1.table('weekFlags').add({ week: new Date(2026, 10, 9).getTime(), reason: 'sick' })
    v1.close()
    const v3 = fresh(name)
    expect(await v3.weekFlags.toArray()).toEqual([{ week: '2026-11-09', reason: 'sick' }])
    expect(await v3.dayTypes.count()).toBe(0)
  })

  test('ADR-016: an open v2 tab hears versionchange, and does not block the upgrade', async () => {
    const name = `vc-${String(Date.now())}`
    const old = openV2(name)
    await old.open()
    const heard = vi.fn()
    old.on('versionchange', () => {
      heard()
      old.close() // what Dexie does by default; the app also asks for a safe reload
      return false
    })
    const v3 = fresh(name)
    await v3.open()
    expect(heard).toHaveBeenCalledTimes(1)
    expect(v3.verno).toBe(3)
  })

  test('ADR-003: an old v2 tab that reopens the upgraded database can still write gym rows', async () => {
    const name = `old-${String(Date.now())}`
    const v3 = fresh(name)
    await v3.open()
    v3.close()
    const old = openV2(name)
    await old.open() // Dexie opens the newer version as is
    await old.table('bodyweights').put({ date: '2026-11-30', kg: 70, at: T0 })
    old.close()
    await v3.open()
    expect(await v3.bodyweights.get('2026-11-30')).toEqual({ date: '2026-11-30', kg: 70, at: T0 })
    expect(v3.verno).toBe(3)
  })
})

describe('diet repo', () => {
  test('the diet profile: defaults until saved, then patches', async () => {
    const d = fresh()
    expect(await getDietProfile(d)).toEqual(DEFAULT_DIET_PROFILE)
    await updateDietProfile({ enabled: true, numbersMode: 'full' }, d, T0)
    expect(await getDietProfile(d)).toMatchObject({
      enabled: true,
      numbersMode: 'full',
      pattern: 'veg',
      updatedAt: T0,
    })
    expect((await d.dietProfile.get('me'))?.id).toBe('me')
  })

  test('log, edit, delete and undo', async () => {
    const d = fresh()
    const row = await logFood(entry('dal-toor-tadka'), d, T0)
    expect(await logsForDay(today, d)).toEqual([row])
    const dal = FOOD('dal-toor-tadka')
    const edited = await updateFoodLog(
      row.id,
      { qty: 2, grams: 400, snapshot: snapshotOf(dal, 400) },
      d,
    )
    expect(edited).toMatchObject({
      qty: 2,
      grams: 400,
      at: T0,
      snapshot: { total: { protein: 22 } },
    })
    expect(await updateFoodLog('nope', { qty: 1 }, d)).toBeUndefined()
    const gone = await deleteFoodLog(row.id, d)
    expect(await logsForDay(today, d)).toEqual([])
    expect(await deleteFoodLog(row.id, d)).toBeUndefined()
    if (!gone) throw new Error('nothing deleted')
    await restoreFoodLog(gone, d)
    expect(await logsForDay(today, d)).toEqual([edited])
  })

  test('a confirmed ghost loses its planned flag', async () => {
    const d = fresh()
    const ghost = await logFood(entry('paneer', 1, { planned: true }), d, T0)
    expect(ghost.planned).toBe(true)
    const real = await updateFoodLog(ghost.id, { planned: false }, d)
    expect(real && 'planned' in real).toBe(false)
  })

  test('writes are clamped to the import schema’s limits, names cleaned', async () => {
    const d = fresh()
    await seedGym(d)
    const row = await logFood(
      entry('roti', 1, { qty: 1e6, grams: -5, name: `  Ro‮ti${'x'.repeat(200)} ` }),
      d,
      T0,
    )
    expect(row.qty).toBe(100)
    expect(row.grams).toBe(0)
    expect(row.name.length).toBeLessThanOrEqual(80)
    expect(row.name.startsWith('Roti')).toBe(true)
    expect((await exportChecked(d, T0)).ok).toBe(true)
  })

  test('a thali is logged in one go, in order', async () => {
    const d = fresh()
    const rows = await logFoods([entry('roti', 2), entry('dal-toor-tadka'), entry('dahi')], d, T0)
    expect((await logsForDay(today, d)).map((l) => l.id)).toEqual(rows.map((r) => r.id))
  })

  test('logs between two days; recent and frequent foods', async () => {
    const d = fresh()
    const day = (k: number) => dayKey(addDays(T0, -k))
    await logFood(entry('poha', 1, { day: day(40) }), d, T0 - 40 * 24 * HOUR)
    await logFood(entry('poha', 1, { day: day(3) }), d, T0 - 3 * 24 * HOUR)
    await logFood(entry('poha', 2, { day: day(2) }), d, T0 - 2 * 24 * HOUR)
    await logFood(entry('chai', 1, { day: day(1) }), d, T0 - 24 * HOUR)
    await logFood(entry('dahi', 1, { day: day(1), planned: true }), d, T0 - 23 * HOUR)
    await logFood({ ...entry('roti'), foodRef: 'vague:bhaari', day: day(1) }, d, T0 - 22 * HOUR)
    expect((await logsBetween(day(3), day(1), d)).length).toBe(5)
    const freq = await frequentFoods(5, d, T0)
    expect(freq.map((f) => [f.foodRef, f.count])).toEqual([
      ['food:poha', 2],
      ['food:chai', 1],
    ])
    expect(freq[0]?.last.qty).toBe(2) // the usual portion is the latest
    expect((await recentFoods(5, d, T0)).map((f) => f.foodRef)).toEqual(['food:chai', 'food:poha'])
  })

  test('recipes and "Packet se" foods: save, update, list, delete', async () => {
    const d = fresh()
    const r = await saveRecipe(
      {
        name: ' Mummy ki dal ',
        cook: '',
        ingredients: [],
        tadka: 'normal',
        consistency: 'normal',
        yieldGrams: 800,
        food: { ...FOOD('dal-moong'), id: 'tmp' },
      },
      d,
      T0,
    )
    expect(r).toMatchObject({
      name: 'Mummy ki dal',
      cook: null,
      food: { id: r.id, name: 'Mummy ki dal' },
      createdAt: T0,
    })
    const r2 = await saveRecipe({ ...r, tadka: 'high' }, d, T0 + 5)
    expect(r2).toMatchObject({ id: r.id, tadka: 'high', createdAt: T0, updatedAt: T0 + 5 })
    expect(await listRecipes(d)).toEqual([r2])
    await deleteRecipe(r.id, d)
    expect(await listRecipes(d)).toEqual([])

    const c = await saveCustomFood({ ...FOOD('whey'), name: 'Packet whey' }, d, T0)
    expect(c).toMatchObject({ source: 'packet', createdAt: T0 })
    const c2 = await saveCustomFood({ ...c, name: 'Whey 2' }, d, T0 + 1)
    expect((await listCustomFoods(d)).map((f) => [f.name, f.createdAt])).toEqual([['Whey 2', T0]])
    expect(c2.id).toBe(c.id)
    await deleteCustomFood(c.id, d)
    expect(await listCustomFoods(d)).toEqual([])
  })

  test('day types: set, clear back to normal, presets, ranges', async () => {
    const d = fresh()
    await setDayType(today, 'roza', undefined, d, T0)
    expect(await getDayType(today, d)).toEqual({ day: today, kind: 'roza', at: T0 })
    await setDayType(today, 'normal', undefined, d, T0)
    expect(await getDayType(today, d)).toBeUndefined()
    await setDayTypes(presetDays('2026-10-11', 'navratri', T0), d)
    expect((await dayTypesBetween('2026-10-10', '2026-10-31', d)).length).toBe(9)
  })

  test('water: a plain counter per day, never below 0 or above 40', async () => {
    const d = fresh()
    expect(await waterOn(today, d)).toBe(0)
    expect(await addWater(today, 1, d, T0)).toBe(1)
    expect(await addWater(today, 2, d, T0)).toBe(3)
    expect(await d.water.get(today)).toEqual({ day: today, glasses: 3, at: T0 })
    expect(await addWater(today, -5, d, T0)).toBe(0)
    expect(await d.water.count()).toBe(0) // zero glasses is no row
    expect(await addWater(today, 99, d, T0)).toBe(MAX_GLASSES)
  })

  test('learned spellings are kept on the device', async () => {
    const d = fresh()
    await learnFoodSpelling('panner', 'food:paneer', d, T0)
    expect((await getDietProfile(d)).spellings).toEqual([
      { text: 'panner', foodRef: 'food:paneer' },
    ])
  })

  test('deleting diet data leaves the gym alone', async () => {
    const d = fresh()
    await seedGym(d)
    await seedDiet(d)
    const gymBefore = await Promise.all(GYM_TABLES.map((t) => d.table(t).toArray()))
    await deleteDietData(d)
    for (const t of DIET_TABLES) expect(await d[t].count(), t).toBe(0)
    expect(await Promise.all(GYM_TABLES.map((t) => d.table(t).toArray()))).toEqual(gymBefore)
  })

  test('"Delete all data" clears diet too', async () => {
    const d = fresh()
    await seedGym(d)
    await seedDiet(d)
    await deleteAllData(d)
    for (const t of DIET_TABLES) expect(await d[t].count(), t).toBe(0)
    expect(await d.sessions.count()).toBe(0)
  })
})

describe('backups with a diet section', () => {
  test('round-trips every diet row exactly', async () => {
    const source = fresh()
    await seedGym(source)
    await seedDiet(source)
    const checked = await exportChecked(source, T0)
    expect(checked.ok).toBe(true)
    const file = await exportData(source, T0)
    expect(file.format).toBe(3)
    expect(file.data.diet.foodLogs).toHaveLength(4)
    const target = fresh()
    expect((await importBackup(JSON.stringify(file), target)).ok).toBe(true)
    const back = await exportData(target, T0)
    expect(back.data.diet).toEqual(file.data.diet)
  })

  test('an old backup (format 2, no diet section) imports unchanged', async () => {
    const source = fresh()
    await seedGym(source)
    const file = await exportData(source, T0)
    const { diet: _diet, ...gymOnly } = file.data
    const old = { ...file, format: 2, data: gymOnly }

    const target = fresh()
    await seedDiet(target) // diet data already on this phone
    const result = await importBackup(JSON.stringify(old), target)
    expect(result).toMatchObject({ ok: true, sessions: 2 })
    const back = await exportData(target, T0)
    const { diet, ...restored } = back.data
    expect({ ...restored, settings: file.data.settings }).toEqual({
      ...gymOnly,
      settings: file.data.settings,
    })
    // A different history (this phone had no workouts): import replaces all data, diet included.
    expect(diet).toEqual({
      profile: null,
      foodLogs: [],
      recipes: [],
      customFoods: [],
      dayTypes: [],
      water: [],
    })
  })

  test('restoring a pre-Khana backup of this same history keeps the diet on the phone (owner decision)', async () => {
    const source = fresh()
    await seedGym(source)
    const file = await exportData(source, T0)
    const { diet: _diet, ...gymOnly } = file.data
    const old = { ...file, format: 2, data: gymOnly }

    const target = fresh()
    await seedGym(target) // the same history…
    await seedDiet(target) // …with meals logged since
    const before = (await exportData(target, T0)).data.diet
    expect(before.foodLogs.length).toBeGreaterThan(0)
    expect((await importBackup(JSON.stringify(old), target)).ok).toBe(true)
    expect((await exportData(target, T0)).data.diet).toEqual(before)
  })

  async function rejects(
    mutate: (diet: Awaited<ReturnType<typeof exportData>>['data']['diet']) => unknown,
  ) {
    const d = fresh()
    await seedGym(d)
    await seedDiet(d)
    const file = await exportData(d, T0)
    const bad = { ...file, data: { ...file.data, diet: mutate(structuredClone(file.data.diet)) } }
    const before = await exportData(d, T0)
    const result = await importBackup(JSON.stringify(bad), d)
    expect(result).toMatchObject({ ok: false, reason: 'invalid' })
    expect(await exportData(d, T0)).toEqual(before)
    return result
  }

  test('bad diet rows are rejected and nothing changes', async () => {
    await rejects((diet) => ({
      ...diet,
      foodLogs: diet.foodLogs.map((l) => ({ ...l, slot: 'brunch' })),
    }))
    await rejects((diet) => ({
      ...diet,
      foodLogs: diet.foodLogs.map((l) => ({ ...l, foodRef: 'evil' })),
    }))
    await rejects((diet) => ({
      ...diet,
      foodLogs: diet.foodLogs.map((l) => ({ ...l, grams: 1e9 })),
    }))
    await rejects((diet) => ({
      ...diet,
      profile: { ...diet.profile, customTarget: { kcal: 500, protein: 50 } },
    }))
    await rejects((diet) => ({ ...diet, profile: { ...diet.profile, katoriMl: 240 } }))
    await rejects((diet) => ({
      ...diet,
      dayTypes: diet.dayTypes.map((t) => ({ ...t, kind: 'normal' })),
    }))
    await rejects((diet) => ({ ...diet, extra: [] }))
    await rejects((diet) => ({
      ...diet,
      customFoods: diet.customFoods.map((f) => ({ ...f, per100: { ...f.per100, kcal: 5000 } })),
    }))
  })

  test('cross-row checks: duplicate ids and days, a recipe whose food is another', async () => {
    expect(
      await rejects((diet) => ({ ...diet, water: [...diet.water, ...diet.water] })),
    ).toMatchObject({
      issues: ['diet.water: duplicate days'],
    })
    const dup = await rejects((diet) => ({
      ...diet,
      foodLogs: [...diet.foodLogs, diet.foodLogs[0]],
    }))
    expect(dup).toMatchObject({ issues: ['diet.foodLogs: duplicate ids'] })
    expect(
      await rejects((diet) => ({ ...diet, recipes: [...diet.recipes, ...diet.recipes] })),
    ).toMatchObject({
      issues: ['diet.recipes: duplicate ids'],
    })
    expect(
      await rejects((diet) => ({
        ...diet,
        customFoods: [...diet.customFoods, ...diet.customFoods],
      })),
    ).toMatchObject({ issues: ['diet.customFoods: duplicate ids'] })
    expect(
      await rejects((diet) => ({ ...diet, dayTypes: [...diet.dayTypes, ...diet.dayTypes] })),
    ).toMatchObject({
      issues: ['diet.dayTypes: duplicate days'],
    })
    expect(
      await rejects((diet) => ({
        ...diet,
        recipes: diet.recipes.map((r) => ({ ...r, food: { ...r.food, id: 'other' } })),
      })),
    ).toMatchObject({ issues: ['diet.recipes: food id mismatch'] })
  })

  test('a backup from a newer app is refused as such', async () => {
    const d = fresh()
    await seedGym(d)
    const file = await exportData(d, T0)
    expect(await importBackup(JSON.stringify({ ...file, format: 4 }), d)).toMatchObject({
      ok: false,
      reason: 'future_version',
    })
  })

  test('every log the repo writes is one the import accepts (quick and vague logs too)', async () => {
    const d = fresh()
    await seedGym(d)
    const quick: FoodLog['snapshot'] = {
      per100: null,
      total: { kcal: 0, protein: 24, carbs: 0, fat: 0, fibre: 0 },
      source: null,
      proteinOnly: true,
    }
    await logFood(
      { ...entry('roti'), foodRef: 'quick:protein', name: 'Sirf protein', snapshot: quick },
      d,
      T0,
    )
    await logFood(
      {
        ...entry('roti'),
        foodRef: 'vague:bhaari',
        name: 'Bahar khaya',
        snapshot: { per100: null, total: null, source: null },
      },
      d,
      T0,
    )
    await updateDietProfile(
      {
        customTarget: { kcal: 1800, protein: 90 },
        templates: [
          {
            id: 't1',
            name: 'Mera nashta',
            items: [{ foodRef: 'food:poha', qty: 1, unit: 'plate' }],
          },
        ],
        adjustments: [{ day: today, kcal: 150, reason: 'fast_loss' }],
        checkInAskedAt: T0,
        screenedAt: T0,
      },
      d,
      T0,
    )
    expect(await exportChecked(d, T0)).toMatchObject({ ok: true })
  })
})
