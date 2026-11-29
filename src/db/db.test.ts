import { dayKey } from '../core/dates.ts'
import { afterEach, describe, expect, test } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { backupFileName, exportData, importBackup, MAX_BACKUP_BYTES } from './backup.ts'
import { openDb, type AppDB } from './db.ts'
import {
  addExtraSet,
  effortOf,
  deleteAllData,
  discardSession,
  doneCount,
  exerciseHistory,
  finishSession,
  getActivePlan,
  getActiveSession,
  getSettings,
  logBodyweight,
  logSet,
  nextCopy,
  saveProfileAndPlan,
  setEffort,
  setSlotExercise,
  startSession,
  swapInSession,
  updateSettings,
} from './repo.ts'

let n = 0
const dbs: AppDB[] = []
function fresh(): AppDB {
  const d = openDb(`test-${String(++n)}-${String(Date.now())}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})

const T0 = Date.UTC(2026, 10, 2, 12)
const HOUR = 3_600_000

/** Logs a full session: every planned set at the given kg × reps. */
async function doWorkout(d: AppDB, at: number, kg: number, reps: number) {
  const plan = await getActivePlan(d)
  if (!plan) throw new Error('no plan')
  const s = await startSession({ plan, profile: makeProfile(), units: 'metric' }, d, at)
  for (const item of s.items)
    for (let i = 0; i < item.prescription.sets; i++)
      await logSet(s, item, { kg, reps, sec: null, rir: 2 }, 'work', d, at + i * 1000)
  await finishSession(s.id, d, at + HOUR)
  return s
}

describe('repo — the core loop against a real IndexedDB (fake-indexeddb)', () => {
  test('onboarding saves a profile and an active plan; youth never get Savage by default', async () => {
    const d = fresh()
    await updateSettings({ savage: true }, d)
    await saveProfileAndPlan(makeProfile({ age: 16 }), d, T0)
    expect((await getSettings(d)).savage).toBe(false)
    const plan = await getActivePlan(d)
    expect(plan?.modes.youth).toBe(true)
  })

  test('start → log → finish → next session progresses from history', async () => {
    const d = fresh()
    await saveProfileAndPlan(makeProfile({ daysPerWeek: 1 }), d, T0)
    const first = await doWorkout(d, T0, 60, 30) // way above every range → top of range
    expect(first.items[0]?.target.rule).toBe('calibrate')

    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    expect(await doneCount(plan.id, d)).toBe(1)
    const second = await startSession(
      { plan, profile: makeProfile(), units: 'metric' },
      d,
      T0 + 48 * HOUR,
    )
    const item = second.items[0]
    expect(item?.target.rule).toMatch(/add_load|rep_ceiling|harder_variation|add_time/)
    const history = await exerciseHistory(item?.exerciseId ?? '', 5, d)
    expect(history).toHaveLength(1)
    expect(history[0]?.sets.length).toBe(item?.prescription.sets)
  })

  test('PRs are detected against earlier sessions, never on the first log', async () => {
    const d = fresh()
    await saveProfileAndPlan(makeProfile({ daysPerWeek: 1 }), d, T0)
    await doWorkout(d, T0, 50, 8)
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const s = await startSession(
      { plan, profile: makeProfile(), units: 'metric' },
      d,
      T0 + 72 * HOUR,
    )
    const item = s.items.find(
      (i) => i.prescription.type !== 'timed' && i.prescription.type !== 'bodyweight',
    )
    if (!item) throw new Error('no weighted item')
    const { pr } = await logSet(
      s,
      item,
      { kg: 55, reps: 8, sec: null, rir: 1 },
      'work',
      d,
      T0 + 72 * HOUR,
    )
    expect(pr?.kind).toBe('weight')
    const { pr: warm } = await logSet(
      s,
      item,
      { kg: 200, reps: 1, sec: null, rir: null },
      'warmup',
      d,
    )
    expect(warm).toBeNull()
  })

  test('sets inside the first-ever session are never PRs, even when they climb', async () => {
    const d = fresh()
    await saveProfileAndPlan(makeProfile({ daysPerWeek: 1 }), d, T0)
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const s = await startSession({ plan, profile: makeProfile(), units: 'metric' }, d, T0)
    const item = s.items[0]
    if (!item) throw new Error('no item')
    const first = await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: 2 }, 'work', d, T0)
    const second = await logSet(s, item, { kg: 60, reps: 8, sec: null, rir: 2 }, 'work', d, T0 + 1)
    expect(first.pr).toBeNull()
    expect(second.pr).toBeNull()
  })

  test('an active session survives a "reload" and can be discarded cleanly', async () => {
    const d = fresh()
    await saveProfileAndPlan(makeProfile(), d, T0)
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const s = await startSession({ plan, profile: makeProfile(), units: 'metric' }, d, T0)
    const item = s.items[0]
    if (!item) throw new Error('no item')
    await logSet(s, item, { kg: 40, reps: 10, sec: null, rir: 2 }, 'work', d, T0)
    await setEffort(s.id, item.slotId, item.exerciseId, 'hard', d)

    // simulate reload: a brand-new connection to the same database
    const again = openDb(d.name)
    dbs.push(again)
    const resumed = await getActiveSession(again)
    expect(resumed?.id).toBe(s.id)
    expect(resumed && effortOf(resumed, item.slotId, item.exerciseId)).toBe('hard')
    expect(await again.sets.where('sessionId').equals(s.id).count()).toBe(1)

    await discardSession(s.id, again)
    expect(await getActiveSession(again)).toBeUndefined()
    expect(await again.sets.count()).toBe(0)
  })

  test('swaps: "sirf aaj" changes only the session; "hamesha" changes the plan', async () => {
    const d = fresh()
    await saveProfileAndPlan(makeProfile(), d, T0)
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const s = await startSession({ plan, profile: makeProfile(), units: 'metric' }, d, T0)
    const item = s.items[0]
    if (!item) throw new Error('no item')
    await addExtraSet(s.id, item.slotId, 1, d)
    const withExtra = await getActiveSession(d)
    if (!withExtra) throw new Error('no session')
    await swapInSession(withExtra, plan, item.slotId, 'goblet-squat', 'metric', d)
    const updated = await getActiveSession(d)
    expect(updated?.items[0]?.exerciseId).toBe('goblet-squat')
    // The set the user added is a choice for the slot: it survives the swap.
    expect(updated?.items[0]?.extraSets).toBe(1)
    expect((await getActivePlan(d))?.days[0]?.slots[0]?.exerciseId).toBe(item.exerciseId)

    await setSlotExercise(plan.id, item.slotId, 'goblet-squat', d)
    expect((await getActivePlan(d))?.days[0]?.slots[0]?.exerciseId).toBe('goblet-squat')
  })

  test('copy rotation state persists between picks', async () => {
    const d = fresh()
    const ctx = { savage: false, sex: 'unspecified' as const, name: 'Rutu' }
    const seen = new Set<string>()
    for (let i = 0; i < 4; i++) seen.add((await nextCopy('workout_start', ctx, d, 0)) ?? '')
    expect(seen.size).toBe(4) // rand = 0 every time, yet no repeats inside the window
  })

  test('delete all data really deletes everything', async () => {
    const d = fresh()
    await saveProfileAndPlan(makeProfile(), d, T0)
    await logBodyweight(72.5, d, T0)
    await deleteAllData(d)
    expect(await d.profile.count()).toBe(0)
    expect(await d.plans.count()).toBe(0)
    expect(await d.bodyweights.count()).toBe(0)
  })
})

describe('backup — export / import (ADR-016)', () => {
  async function seeded() {
    const d = fresh()
    await saveProfileAndPlan(makeProfile({ daysPerWeek: 2 }), d, T0)
    await doWorkout(d, T0, 40, 10)
    await doWorkout(d, T0 + 50 * HOUR, 42.5, 10)
    await logBodyweight(74, d, T0)
    return d
  }

  test('round-trips every row exactly', async () => {
    const source = await seeded()
    const json = JSON.stringify(await exportData(source, T0))
    const target = fresh()
    const result = await importBackup(json, target)
    expect(result).toMatchObject({ ok: true, sessions: 2 })
    const restored = await exportData(target, T0)
    const original = await exportData(source, T0)
    // Every row comes back exactly, except that the restored data now counts as backed up at
    // the backup's own time (it is at least that recent).
    expect(restored.data.settings?.lastBackupAt).toBe(T0)
    expect({
      ...restored,
      data: { ...restored.data, settings: original.data.settings },
    }).toEqual(original)
    // The local date, whatever the zone the tests run in.
    expect(backupFileName(T0)).toBe(`fitaashiq-backup-${dayKey(T0)}.json`)
  })

  test('a backup without a profile is rejected, data untouched', async () => {
    const d = await seeded()
    const backup = await exportData(d, T0)
    await expectRejected(
      JSON.stringify({ ...backup, data: { ...backup.data, profile: null } }),
      'invalid',
    )
  })

  async function expectRejected(text: string, reason: string, size?: number) {
    const d = await seeded()
    const before = await exportData(d, T0)
    const result = await importBackup(text, d, size)
    expect(result).toMatchObject({ ok: false, reason })
    expect(await exportData(d, T0)).toEqual(before) // existing data untouched
  }

  test('rejects oversized files before parsing', async () => {
    await expectRejected('{}', 'too_big', MAX_BACKUP_BYTES + 1)
  })

  test('rejects non-JSON and future formats', async () => {
    await expectRejected('not json {', 'not_json')
    await expectRejected(
      JSON.stringify({ app: 'fitaashiq', format: 99, data: {} }),
      'future_version',
    )
  })

  test('rejects unknown keys, out-of-range numbers and wrong enums', async () => {
    const good = await exportData(await seeded(), T0)
    const withExtra = { ...good, data: { ...good.data, evil: [] } }
    await expectRejected(JSON.stringify(withExtra), 'invalid')
    const badAge = { ...good, data: { ...good.data, profile: { ...good.data.profile, age: 7 } } }
    await expectRejected(JSON.stringify(badAge), 'invalid')
    const badReps = {
      ...good,
      data: { ...good.data, sets: good.data.sets.map((s) => ({ ...s, reps: 1e9 })) },
    }
    await expectRejected(JSON.stringify(badReps), 'invalid')
    const badRegion = {
      ...good,
      data: {
        ...good.data,
        plans: good.data.plans.map((p) => ({ ...p, targets: { abs: 1, gills: 3 } })),
      },
    }
    await expectRejected(JSON.stringify(badRegion), 'invalid')
  })

  test('prototype-pollution payloads are stripped and never reach Object.prototype', async () => {
    const good = await exportData(await seeded(), T0)
    const text = JSON.stringify(good).replace('"data":{', '"data":{"__proto__":{"polluted":true},')
    const d = fresh()
    const result = await importBackup(text, d)
    expect(result.ok).toBe(true)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  test('bidi and control characters are removed from strings', async () => {
    const good = await exportData(await seeded(), T0)
    const evil = {
      ...good,
      data: { ...good.data, profile: { ...good.data.profile, nickname: 'Ru‮tu\u0007' } },
    }
    const d = fresh()
    expect((await importBackup(JSON.stringify(evil), d)).ok).toBe(true)
    expect((await d.profile.get('me'))?.nickname).toBe('Rutu')
  })
})
