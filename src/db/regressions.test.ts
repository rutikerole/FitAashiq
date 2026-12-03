// Regression tests for issues found in the adversarial review (OVERNIGHT_LOG, Phase 10).
import { Dexie } from 'dexie'
import { afterEach, describe, expect, test } from 'vitest'
import { EXERCISES } from '../core/data/exercises.ts'
import { candidates } from '../core/engine/candidates.ts'
import { contextFrom } from '../core/engine/context.ts'
import { makeProfile } from '../core/test/fixtures.ts'
import { exportChecked, exportData, importBackup, migrate } from './backup.ts'
import type { Plan } from '../core/types.ts'
import { openDb, type AppDB } from './db.ts'
import {
  addExtraSet,
  effortOf,
  setEffort,
  exerciseHistory,
  finishErrorText,
  finishSession,
  getActivePlan,
  getActiveSession,
  logSet,
  pauseWeek,
  PlanUpdateError,
  saveProfileAndPlan,
  setRest,
  setSlotExercise,
  startManualDeload,
  startSession,
  swapInSession,
} from './repo.ts'

let n = 0
const dbs: AppDB[] = []
const fresh = () => {
  const d = openDb(`reg-${String(++n)}-${String(Date.now())}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})
const T0 = Date.UTC(2026, 10, 2, 12)
const HOUR = 3_600_000

async function setup(profile = makeProfile({ daysPerWeek: 1 })) {
  const d = fresh()
  await saveProfileAndPlan(profile, d, T0)
  const plan = await getActivePlan(d)
  if (!plan) throw new Error('no plan')
  return { d, plan, profile }
}

describe('review regressions', () => {
  test('exports always restore: extreme +Set / −15 taps are clamped and checked', async () => {
    const { d, plan, profile } = await setup()
    const s = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const item = s.items[0]
    if (!item) throw new Error('no item')
    for (let i = 0; i < 15; i++) await addExtraSet(s.id, item.slotId, 1, d)
    for (let i = 0; i < 12; i++) await setRest(s.id, null, -15, d)
    await logSet(s, item, { kg: 60, reps: 8, sec: null, rir: 2 }, 'work', d, T0)
    await finishSession(s.id, d, T0 + HOUR)
    const checked = await exportChecked(d, T0)
    expect(checked.ok).toBe(true)
    const target = fresh()
    expect((await importBackup(JSON.stringify(await exportData(d, T0)), target)).ok).toBe(true)
  })

  test('only one active workout can exist (double tap / second tab)', async () => {
    const { d, plan, profile } = await setup()
    const a = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const b = await startSession({ plan, profile, units: 'metric' }, d, T0 + 1)
    expect(b.id).toBe(a.id)
    expect(await d.sessions.where('status').equals('active').count()).toBe(1)
  })

  test('a swap keeps earlier sets with their own exercise; order is per exercise', async () => {
    const { d, plan, profile } = await setup()
    const s = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const item = s.items[0]
    if (!item) throw new Error('no item')
    await logSet(s, item, { kg: 100, reps: 8, sec: null, rir: 2 }, 'work', d, T0)
    await swapInSession(s, plan, item.slotId, 'goblet-squat', 'metric', d)
    const after = await getActiveSession(d)
    const swapped = after?.items.find((i) => i.slotId === item.slotId)
    if (!after || !swapped) throw new Error('no session')
    const { set } = await logSet(
      after,
      swapped,
      { kg: 20, reps: 10, sec: null, rir: 2 },
      'work',
      d,
      T0 + 1,
    )
    expect(set.exerciseId).toBe('goblet-squat')
    expect(set.order).toBe(0)
    const all = await d.sets.where('sessionId').equals(s.id).toArray()
    expect(all.map((x) => x.exerciseId).sort()).toEqual([item.exerciseId, 'goblet-squat'].sort())
  })

  test('deload sessions never become the next block’s baseline', async () => {
    const { d, plan, profile } = await setup()
    const s1 = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const item = s1.items[0]
    if (!item) throw new Error('no item')
    await logSet(s1, item, { kg: 100, reps: 8, sec: null, rir: 2 }, 'work', d, T0)
    await finishSession(s1.id, d, T0 + HOUR)
    await d.sessions.add({ ...s1, id: 'deload-1', deload: true, startedAt: T0 + 48 * HOUR })
    await d.sets.add({
      id: 'dl-set',
      sessionId: 'deload-1',
      exerciseId: item.exerciseId,
      slotId: item.slotId,
      order: 0,
      kind: 'work',
      kg: 90,
      reps: 6,
      sec: null,
      rir: 4,
      doneAt: T0 + 48 * HOUR,
    })
    const history = await exerciseHistory(item.exerciseId, 2, d)
    expect(history).toHaveLength(1)
    expect(history[0]?.sets[0]?.kg).toBe(100)
  })

  test('bodyweight graduates to the harder variation in the next session', async () => {
    const profile = makeProfile({ daysPerWeek: 1, equipment: 'bodyweight', extras: ['bench'] })
    const { d, plan } = await setup(profile)
    const s1 = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const pushSlot = s1.items.find((i) => i.exerciseId === 'push-up')
    if (!pushSlot) throw new Error(`no push-up in ${s1.items.map((i) => i.exerciseId).join(',')}`)
    for (let i = 0; i < pushSlot.prescription.sets; i++)
      await logSet(s1, pushSlot, { kg: null, reps: 20, sec: null, rir: 2 }, 'work', d, T0 + i)
    await finishSession(s1.id, d, T0 + HOUR)
    const s2 = await startSession({ plan, profile, units: 'metric' }, d, T0 + 48 * HOUR)
    const next = s2.items.find((i) => i.slotId === pushSlot.slotId)
    const harderAlreadyToday = s2.items.some(
      (i) => i.slotId !== pushSlot.slotId && i.exerciseId === 'decline-push-up',
    )
    if (harderAlreadyToday) {
      // Never the same exercise twice in one session: extend reps instead.
      expect(next?.target.rule).toBe('rep_ceiling')
    } else {
      expect(next?.exerciseId).toBe('decline-push-up')
      expect(next?.graduatedFrom).toBe('push-up')
    }
  })

  test('without the kit to graduate, the rep range extends instead (never a lower target)', async () => {
    const profile = makeProfile({ daysPerWeek: 1, equipment: 'bodyweight', extras: [] })
    const { d, plan } = await setup(profile)
    const s1 = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const pushSlot = s1.items.find((i) => i.exerciseId === 'push-up')
    if (!pushSlot) throw new Error('no push-up')
    for (let i = 0; i < pushSlot.prescription.sets; i++)
      await logSet(s1, pushSlot, { kg: null, reps: 20, sec: null, rir: 2 }, 'work', d, T0 + i)
    await finishSession(s1.id, d, T0 + HOUR)
    const s2 = await startSession({ plan, profile, units: 'metric' }, d, T0 + 48 * HOUR)
    const next = s2.items.find((i) => i.slotId === pushSlot.slotId)
    expect(next?.exerciseId).toBe('push-up')
    expect(next?.target.rule).toBe('rep_ceiling')
    expect(next?.target.value).toBeGreaterThan(pushSlot.prescription.range[1])
  })

  test('rebuilding the plan keeps "hamesha" swaps', async () => {
    const { d, plan, profile } = await setup(makeProfile({ daysPerWeek: 3 }))
    const slot = plan.days[0]?.slots[0]
    if (!slot) throw new Error('no slot')
    await setSlotExercise(plan.id, slot.id, 'goblet-squat', d)
    await saveProfileAndPlan({ ...profile, goal: 'strength' }, d, T0 + HOUR)
    const rebuilt = await getActivePlan(d)
    expect(rebuilt?.id).not.toBe(plan.id)
    expect(rebuilt?.days[0]?.slots.find((x) => x.id === slot.id)?.exerciseId).toBe('goblet-squat')
  })

  test('backups naming unknown exercises are rejected (no crash-on-launch)', async () => {
    const { d } = await setup()
    const data = await exportData(d, T0)
    const bad = {
      ...data,
      data: {
        ...data.data,
        plans: data.data.plans.map((p) => ({
          ...p,
          days: p.days.map((day) => ({
            ...day,
            slots: day.slots.map((x) => ({ ...x, exerciseId: 'no-such-lift' })),
          })),
        })),
      },
    }
    expect(await importBackup(JSON.stringify(bad), fresh())).toMatchObject({
      ok: false,
      reason: 'invalid',
    })
  })

  test('format-1 backups (timestamp week flags) are migrated, not rejected', () => {
    const v1 = {
      app: 'fitaashiq',
      format: 1,
      data: { weekFlags: [{ week: new Date(2026, 10, 2).getTime(), reason: 'travel' }] },
    }
    // Through format 2 and on to format 3 (Khana, which adds only an optional diet section).
    expect(migrate(v1)).toMatchObject({
      format: 3,
      data: { weekFlags: [{ week: '2026-11-02', reason: 'travel' }] },
    })
  })

  test('DB v1 → v2 upgrade converts paused-week timestamps to date keys', async () => {
    const name = `mig-${String(Date.now())}`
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
    const v2 = openDb(name)
    dbs.push(v2)
    expect(await v2.weekFlags.toArray()).toEqual([{ week: '2026-11-09', reason: 'sick' }])
    await pauseWeek('travel', v2, new Date(2026, 10, 18).getTime())
    expect((await v2.weekFlags.toArray()).map((f) => f.week)).toContain('2026-11-16')
  })

  test('verification: two pauses for one week in different time zones upgrade cleanly', async () => {
    const name = `mig2-${String(Date.now())}`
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
    const monday = new Date(2026, 10, 9).getTime()
    await v1.table('weekFlags').bulkAdd([
      { week: monday, reason: 'travel' },
      { week: monday + 5 * HOUR, reason: 'travel' },
    ])
    v1.close()
    const v2 = openDb(name)
    dbs.push(v2)
    expect(await v2.weekFlags.toArray()).toEqual([{ week: '2026-11-09', reason: 'travel' }])
  })

  test('verification: concurrent starts still produce exactly one active workout', async () => {
    const { d, plan, profile } = await setup()
    const [a, b] = await Promise.all([
      startSession({ plan, profile, units: 'metric' }, d, T0),
      startSession({ plan, profile, units: 'metric' }, d, T0),
    ])
    expect(a.id).toBe(b.id)
    expect(await d.sessions.where('status').equals('active').count()).toBe(1)
  })

  test('verification: rebuilding re-picks non-swapped slots for the new situation', async () => {
    const { d, plan, profile } = await setup(makeProfile({ daysPerWeek: 3 }))
    await saveProfileAndPlan({ ...profile, injuries: ['shoulder'] }, d, T0 + HOUR)
    const rebuilt = await getActivePlan(d)
    const { generatePlan } = await import('../core/engine/generate.ts')
    const freshPlan = generatePlan({ ...profile, injuries: ['shoulder'] }, { id: 'x', now: 0 })
    expect(rebuilt?.days.map((x) => x.slots.map((sl) => sl.exerciseId))).toEqual(
      freshPlan.days.map((x) => x.slots.map((sl) => sl.exerciseId)),
    )
    expect(plan.id).not.toBe(rebuilt?.id)
  })

  test('verification 2: graduation is saved only when the harder move was trained', async () => {
    const profile = makeProfile({ daysPerWeek: 1, equipment: 'bodyweight', extras: [] })
    const { d, plan } = await setup(profile)
    const s1 = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const squat = s1.items.find((i) => i.exerciseId === 'bodyweight-squat')
    if (!squat) throw new Error(`no squat in ${s1.items.map((i) => i.exerciseId).join(',')}`)
    for (let i = 0; i < squat.prescription.sets; i++)
      await logSet(s1, squat, { kg: null, reps: 40, sec: null, rir: 3 }, 'work', d, T0 + i)
    await finishSession(s1.id, d, T0 + HOUR)

    // Graduates at start, but discarding must not change the plan.
    const s2 = await startSession({ plan, profile, units: 'metric' }, d, T0 + 48 * HOUR)
    const grad = s2.items.find((i) => i.slotId === squat.slotId)
    expect(grad?.graduatedFrom).toBe('bodyweight-squat')
    expect(grad?.target.rule).not.toBe('harder_variation')
    const { discardSession } = await import('./repo.ts')
    await discardSession(s2.id, d)
    expect(
      (await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === squat.slotId)?.exerciseId,
    ).toBe('bodyweight-squat')

    // Trained and finished: now the plan moves up the ladder.
    const s3 = await startSession({ plan, profile, units: 'metric' }, d, T0 + 96 * HOUR)
    const g3 = s3.items.find((i) => i.slotId === squat.slotId)
    if (!g3) throw new Error('no slot')
    await logSet(s3, g3, { kg: null, reps: 10, sec: null, rir: 2 }, 'work', d, T0 + 96 * HOUR)
    await finishSession(s3.id, d, T0 + 97 * HOUR)
    const slot = (await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === squat.slotId)
    expect(slot).toMatchObject({ exerciseId: g3.exerciseId, graduated: true })
  })

  test('verification 3: an at-home graduation never changes the plan', async () => {
    const profile = makeProfile({ daysPerWeek: 1, equipment: 'bodyweight', extras: [] })
    const { d, plan } = await setup(profile)
    const s1 = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const push = s1.items.find((i) => i.exerciseId === 'push-up')
    if (!push) throw new Error('no push-up')
    for (let i = 0; i < push.prescription.sets; i++)
      await logSet(s1, push, { kg: null, reps: 40, sec: null, rir: 3 }, 'work', d, T0 + i)
    await finishSession(s1.id, d, T0 + HOUR)
    const s2 = await startSession(
      { plan, profile, units: 'metric', atHome: { base: 'bodyweight', extras: ['bench'] } },
      d,
      T0 + 48 * HOUR,
    )
    const g = s2.items.find((i) => i.slotId === push.slotId)
    if (!g) throw new Error('no slot')
    await logSet(s2, g, { kg: null, reps: 8, sec: null, rir: 2 }, 'work', d, T0 + 48 * HOUR)
    await finishSession(s2.id, d, T0 + 49 * HOUR)
    expect(
      (await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === push.slotId)?.exerciseId,
    ).toBe('push-up')
  })

  test('verification 3: unflagged legacy swaps survive a rebuild', async () => {
    const { d, plan, profile } = await setup(makeProfile({ daysPerWeek: 3 }))
    const slot = plan.days[0]?.slots[0]
    if (!slot) throw new Error('no slot')
    // simulate a plan saved before the `swapped` flag existed
    await d.plans.put({
      ...plan,
      days: plan.days.map((day) => ({
        ...day,
        slots: day.slots.map(({ swapped: _flag, ...x }) =>
          x.id === slot.id ? { ...x, exerciseId: 'goblet-squat' } : x,
        ),
      })),
    })
    await saveProfileAndPlan({ ...profile, goal: 'recomp' }, d, T0 + HOUR)
    expect((await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === slot.id)?.exerciseId).toBe(
      'goblet-squat',
    )
  })

  test('verification 4: graduations never leave the slot’s region (coverage stays guaranteed)', async () => {
    const profile = makeProfile({ daysPerWeek: 1, equipment: 'bodyweight', extras: ['bench'] })
    const { d, plan } = await setup(profile)
    for (let k = 0; k < 4; k++) {
      const s = await startSession({ plan, profile, units: 'metric' }, d, T0 + k * 48 * HOUR)
      for (const item of s.items) {
        expect(exerciseRegion(item.exerciseId)).toBe(item.region)
        await logSet(
          s,
          item,
          { kg: null, reps: 40, sec: 90, rir: 3 },
          'work',
          d,
          T0 + k * 48 * HOUR + 1,
        )
      }
      await finishSession(s.id, d, T0 + k * 48 * HOUR + HOUR)
    }
    for (const day of (await getActivePlan(d))?.days ?? [])
      for (const slot of day.slots) expect(exerciseRegion(slot.exerciseId)).toBe(slot.region)
  })

  test('verification 6: graduations carry over only while the kit is unchanged', async () => {
    const profile = makeProfile({ daysPerWeek: 1, equipment: 'bodyweight', extras: [] })
    const { d, plan } = await setup(profile)
    const slot = plan.days[0]?.slots.find((x) => x.exerciseId === 'bodyweight-squat')
    if (!slot) throw new Error('no squat slot')
    await d.plans.put({
      ...plan,
      days: plan.days.map((day) => ({
        ...day,
        slots: day.slots.map((x) =>
          x.id === slot.id ? { ...x, exerciseId: 'split-squat', graduated: true } : x,
        ),
      })),
    })
    await saveProfileAndPlan({ ...profile, goal: 'recomp' }, d, T0 + HOUR) // same kit
    expect((await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === slot.id)?.exerciseId).toBe(
      'split-squat',
    )
    await saveProfileAndPlan({ ...profile, equipment: 'gym' }, d, T0 + 2 * HOUR) // new kit
    expect(
      (await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === slot.id)?.exerciseId,
    ).not.toBe('split-squat')
  })
})

function exerciseRegion(id: string) {
  return Object.entries(EXERCISES.find((e) => e.id === id)?.targets ?? {}).find(
    ([, w]) => w === 1,
  )?.[0]
}

describe('verification 7', () => {
  test('a graduation on top of a "hamesha" swap still follows the kit rule', async () => {
    const d = openDb(`v7-${String(Date.now())}`)
    const profile = makeProfile({ daysPerWeek: 1, equipment: 'bodyweight', extras: [] })
    await saveProfileAndPlan(profile, d, T0)
    const plan = await getActivePlan(d)
    const slot = plan?.days[0]?.slots.find((x) => x.exerciseId === 'bodyweight-squat')
    if (!plan || !slot) throw new Error('setup')
    await setSlotExercise(plan.id, slot.id, 'bodyweight-squat', d)
    const fresh = await getActivePlan(d)
    if (!fresh) throw new Error('setup')
    const s1 = await startSession({ plan: fresh, profile, units: 'metric' }, d, T0)
    const item = s1.items.find((i) => i.slotId === slot.id)
    if (!item) throw new Error('setup')
    for (let i = 0; i < item.prescription.sets; i++)
      await logSet(s1, item, { kg: null, reps: 60, sec: null, rir: 3 }, 'work', d, T0 + i)
    await finishSession(s1.id, d, T0 + HOUR)
    const s2 = await startSession({ plan: fresh, profile, units: 'metric' }, d, T0 + 48 * HOUR)
    const g = s2.items.find((i) => i.slotId === slot.id)
    if (!g) throw new Error('setup')
    await logSet(s2, g, { kg: null, reps: 10, sec: null, rir: 2 }, 'work', d, T0 + 48 * HOUR)
    await finishSession(s2.id, d, T0 + 49 * HOUR)
    const after = (await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === slot.id)
    expect(after).toMatchObject({ graduated: true, swapped: false })
    await saveProfileAndPlan({ ...profile, equipment: 'gym' }, d, T0 + 50 * HOUR)
    expect(
      (await getActivePlan(d))?.days[0]?.slots.find((x) => x.id === slot.id)?.exerciseId,
    ).not.toBe(g.exerciseId)
    await d.delete()
  })
})

describe('verification 10', () => {
  test('editing details with the same split keeps the block position (no reset to week 1)', async () => {
    const { blockPosition } = await import('../core/engine/session.ts')
    const d = openDb(`v10-${String(Date.now())}`)
    const profile = makeProfile({ daysPerWeek: 1 })
    await saveProfileAndPlan(profile, d, T0)
    for (let k = 0; k < 3; k++) {
      const plan = await getActivePlan(d)
      if (!plan) throw new Error('no plan')
      const s = await startSession({ plan, profile, units: 'metric' }, d, T0 + k * 48 * HOUR)
      const item = s.items[0]
      if (!item) throw new Error('no item')
      await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: 2 }, 'work', d, T0 + k * 48 * HOUR)
      await finishSession(s.id, d, T0 + k * 48 * HOUR + HOUR)
    }
    const before = await getActivePlan(d)
    if (!before) throw new Error('no plan')
    const posBefore = blockPosition(before, 3)
    await saveProfileAndPlan({ ...profile, weightKg: 80 }, d, T0 + 200 * HOUR)
    const after = await getActivePlan(d)
    if (!after) throw new Error('no plan')
    expect(after.id).not.toBe(before.id)
    expect(blockPosition(after, 0)).toMatchObject({ week: posBefore.week, block: posBefore.block })
    await d.delete()
  })
})

describe('verification 10b', () => {
  test('changing experience restarts the level-up count (no double level-up)', async () => {
    const d = openDb(`v10b-${String(Date.now())}`)
    const profile = makeProfile()
    await saveProfileAndPlan(profile, d, T0)
    const first = await d.profile.get('me')
    await saveProfileAndPlan({ ...profile, weightKg: 81 }, d, T0 + HOUR) // same level: unchanged
    expect((await d.profile.get('me'))?.levelSince).toBe(first?.levelSince)
    await saveProfileAndPlan({ ...profile, experience: 'intermediate' }, d, T0 + 2 * HOUR) // level up
    expect((await d.profile.get('me'))?.levelSince).toBe(T0 + 2 * HOUR)
    await d.delete()
  })
})

describe('supersets in stored sessions (ADR-025)', () => {
  test('a quick workout never keeps half a pair, and a full session keeps both halves', async () => {
    const profile = makeProfile({ daysPerWeek: 3, sessionMinutes: 45, experience: 'intermediate' })
    for (const quick of [false, true]) {
      const { d, plan } = await setup(profile)
      const s = await startSession({ plan, profile, units: 'metric', quick }, d, T0)
      const labels = s.items.flatMap((i) => (i.superset ? [i.superset] : []))
      for (const l of labels) expect(labels.filter((x) => x === l)).toHaveLength(2)
      if (!quick) expect(labels.length).toBeGreaterThan(0)
    }
  })

  test('labels survive a backup round trip', async () => {
    const profile = makeProfile({ daysPerWeek: 3, sessionMinutes: 45, experience: 'intermediate' })
    const { d, plan } = await setup(profile)
    expect(plan.days.some((day) => day.slots.some((sl) => sl.pair))).toBe(true)
    const s = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const first = s.items[0]
    if (!first) throw new Error('empty session')
    await logSet(s, first, { kg: 40, reps: 8, sec: null, rir: null }, 'work', d, T0 + 60_000)
    await finishSession(s.id, d, T0 + HOUR)
    const checked = await exportChecked(d, T0 + HOUR)
    expect(checked.ok).toBe(true)
    if (!checked.ok) return
    const target = fresh()
    expect((await importBackup(JSON.stringify(checked.data), target)).ok).toBe(true)
    const restored = await getActivePlan(target)
    expect(restored?.days.map((x) => x.slots.map((sl) => sl.pair ?? null))).toEqual(
      plan.days.map((x) => x.slots.map((sl) => sl.pair ?? null)),
    )
  })
})

test('the quick workout keeps the most important lifts by role, not the first three in order', async () => {
  const profile = makeProfile({ daysPerWeek: 3, sessionMinutes: 45, experience: 'intermediate' })
  const d = fresh()
  const plan = await saveProfileAndPlan(profile, d, T0)
  const s = await startSession({ plan, profile, units: 'metric', quick: true }, d, T0)
  const day = plan.days[0]
  if (!day) throw new Error('no day')
  const rank = { main: 0, secondary: 1, accessory: 2 }
  const best = [...day.slots].sort((a, b) => rank[a.role] - rank[b.role]).slice(0, 3)
  expect(s.items.map((i) => i.slotId).sort()).toEqual(best.map((x) => x.id).sort())
})

test('two early deloads never make the block number go backwards', async () => {
  // Intermediate, 3 days: 18-session blocks.
  const profile = makeProfile({ daysPerWeek: 3, experience: 'intermediate' })
  const d = fresh()
  await saveProfileAndPlan(profile, d, T0)
  let last = -1
  const step = async (deloadAt: Set<number>, total: number) => {
    for (let i = 0; i < total; i++) {
      const plan = await getActivePlan(d)
      if (!plan) throw new Error('no plan')
      const done = await d.sessions.where('status').equals('done').count()
      if (deloadAt.has(done)) await startManualDeload(plan.id, d)
      const fresh = await getActivePlan(d)
      if (!fresh) throw new Error('no plan')
      const s = await startSession({ plan: fresh, profile, units: 'metric' }, d, T0 + i * HOUR)
      expect(s.block).toBeGreaterThanOrEqual(last)
      last = s.block
      const item = s.items[0]
      if (!item) throw new Error('empty')
      await logSet(s, item, { kg: 20, reps: 8, sec: null, rir: null }, 'work', d, T0 + i * HOUR + 1)
      await finishSession(s.id, d, T0 + i * HOUR + 2)
    }
  }
  await step(new Set([5, 8, 30]), 40)
  expect(last).toBeGreaterThanOrEqual(2)
})

test('a failed finish says whether the workout was saved', () => {
  expect(finishErrorText(new PlanUpdateError(new Error('disk full')))).toMatch(
    /^Workout saved\. Updating the plan .*disk full/,
  )
  expect(finishErrorText(new Error('quota'))).toMatch(/^Workout save nahi hua \(quota\)/)
})

test('a swap gives the new exercise its own rating; the old one keeps its rating via RIR', async () => {
  const profile = makeProfile({ daysPerWeek: 3, sessionMinutes: 60 })
  const d = fresh()
  const plan = await saveProfileAndPlan(profile, d, T0)
  const s = await startSession({ plan, profile, units: 'metric' }, d, T0)
  const item = s.items[0]
  if (!item) throw new Error('empty session')
  const oldId = item.exerciseId
  const { set } = await logSet(
    s,
    item,
    { kg: 40, reps: 8, sec: null, rir: null },
    'work',
    d,
    T0 + 1,
  )
  // What the logger does on "Fail hua": rate the slot and record RIR 0 on the last set.
  await setEffort(s.id, item.slotId, oldId, 'fail', d)
  await d.sets.update(set.id, { rir: 0 })
  const alt = candidates(item.region, item.role, contextFrom(profile)).find((e) => e.id !== oldId)
  if (!alt) throw new Error('no alternative')
  const row = await getActiveSession(d)
  if (!row) throw new Error('no session')
  await swapInSession(row, plan, item.slotId, alt.id, 'metric', d)
  expect((await getActiveSession(d))?.effort[item.slotId]).toBeUndefined() // the new one is asked
  const swapped = (await getActiveSession(d))?.items[0]
  if (!swapped) throw new Error('no item')
  await logSet(row, swapped, { kg: 20, reps: 10, sec: null, rir: null }, 'work', d, T0 + 2)
  await setEffort(s.id, item.slotId, alt.id, 'right', d)
  await finishSession(s.id, d, T0 + HOUR)
  expect((await exerciseHistory(oldId, 1, d))[0]?.effort).toBe('fail')
  expect((await exerciseHistory(alt.id, 1, d))[0]?.effort).toBe('right')
})

describe('ratings are per exercise (pass 23)', () => {
  async function ratedThenSwapped() {
    const profile = makeProfile({ daysPerWeek: 3, sessionMinutes: 60 })
    const d = fresh()
    const plan = await saveProfileAndPlan(profile, d, T0)
    const s = await startSession({ plan, profile, units: 'metric' }, d, T0)
    const item = s.items[0]
    if (!item) throw new Error('empty session')
    const x = item.exerciseId
    const y = candidates(item.region, item.role, contextFrom(profile)).find((e) => e.id !== x)?.id
    if (!y) throw new Error('no alternative')
    await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: null }, 'work', d, T0 + 1)
    await setEffort(s.id, item.slotId, x, 'fail', d)
    return { d, plan, s, item, x, y }
  }
  const swap = async (d: AppDB, plan: Plan, slotId: string, to: string) => {
    const row = await getActiveSession(d)
    if (!row) throw new Error('no session')
    await swapInSession(row, plan, slotId, to, 'metric', d)
  }

  test('a swap keeps a "fail" in the session, so block recovery still sees it', async () => {
    const { d, plan, item, y } = await ratedThenSwapped()
    await swap(d, plan, item.slotId, y)
    expect(Object.values((await getActiveSession(d))?.effort ?? {})).toContain('fail')
  })

  test('X → Y → X keeps X’s rating', async () => {
    const { d, plan, s, item, x, y } = await ratedThenSwapped()
    await swap(d, plan, item.slotId, y)
    await swap(d, plan, item.slotId, x)
    const row = await getActiveSession(d)
    if (!row) throw new Error('no session')
    expect(effortOf(row, item.slotId, x)).toBe('fail')
    expect(effortOf(row, item.slotId, y)).toBeUndefined()
    await finishSession(s.id, d, T0 + HOUR)
    expect((await exerciseHistory(x, 1, d))[0]?.effort).toBe('fail')
  })

  test('rating, an extra set, then a swap keeps the rating', async () => {
    const { d, plan, s, item, x, y } = await ratedThenSwapped()
    await addExtraSet(s.id, item.slotId, 1, d)
    const row = await getActiveSession(d)
    const extra = row?.items[0]
    if (!row || !extra) throw new Error('no session')
    await logSet(row, extra, { kg: 40, reps: 7, sec: null, rir: null }, 'work', d, T0 + 2)
    await swap(d, plan, item.slotId, y)
    await finishSession(s.id, d, T0 + HOUR)
    expect((await exerciseHistory(x, 1, d))[0]?.effort).toBe('fail')
  })

  test('sessions saved with bare slot keys still read correctly', () => {
    const legacy = {
      effort: { s1: 'hard' as const },
      items: [{ slotId: 's1', exerciseId: 'goblet-squat' }],
    } as unknown as Parameters<typeof effortOf>[0]
    expect(effortOf(legacy, 's1', 'goblet-squat')).toBe('hard')
    expect(effortOf(legacy, 's1', 'barbell-back-squat')).toBeUndefined() // swapped out earlier
  })
})

test('"− Set" never plans fewer sets than are already logged (double tap on a slow phone)', async () => {
  const profile = makeProfile({ daysPerWeek: 3, sessionMinutes: 60 })
  const d = fresh()
  const plan = await saveProfileAndPlan(profile, d, T0)
  const s = await startSession({ plan, profile, units: 'metric' }, d, T0)
  const item = s.items.find((i) => i.prescription.sets >= 3)
  if (!item) throw new Error('need a 3-set exercise')
  await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: null }, 'work', d, T0 + 1)
  await logSet(s, item, { kg: 40, reps: 8, sec: null, rir: null }, 'work', d, T0 + 2)
  // Two taps that both passed the screen's "more planned than done" check.
  await Promise.all([addExtraSet(s.id, item.slotId, -1, d), addExtraSet(s.id, item.slotId, -1, d)])
  const row = await getActiveSession(d)
  const after = row?.items.find((i) => i.slotId === item.slotId)
  if (!after) throw new Error('no item')
  expect(after.prescription.sets + after.extraSets).toBe(2)
})
