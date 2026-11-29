// Plan changes and restores that happen while a workout is in progress (pass 35).
import { afterEach, expect, test } from 'vitest'
import { nextVolumeStep } from '../core/engine/blocks.ts'
import { addDays, weekKey, weekStart } from '../core/dates.ts'
import { streak } from '../core/stats/streak.ts'
import { candidates, exercise } from '../core/engine/candidates.ts'
import { contextFrom } from '../core/engine/context.ts'
import { generatePlan } from '../core/engine/generate.ts'
import { blockPosition } from '../core/engine/session.ts'
import { makeProfile } from '../core/test/fixtures.ts'
import { exportChecked, exportData, importBackup } from './backup.ts'
import { openDb, type AppDB } from './db.ts'
import {
  doneCount,
  finishSession,
  getActivePlan,
  logSet,
  rebuildPlan,
  resumePendingAdvance,
  saveProfileAndPlan,
  setEffort,
  setSlotExercise,
  startManualDeload,
  startSession,
  swapInSession,
  WorkoutRunningError,
} from './repo.ts'

let n = 0
const dbs: AppDB[] = []
const fresh = () => {
  const d = openDb(`active-${String(++n)}-${String(Date.now())}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})
function need<T>(x: T | undefined): T {
  if (x === undefined) throw new Error('missing test data')
  return x
}
const T0 = Date.UTC(2026, 10, 2, 12)
const DAY = 86_400_000
const SET = { kg: 20, reps: 10, sec: null, rir: null }
const profile = makeProfile({
  daysPerWeek: 3,
  sessionMinutes: 90,
  experience: 'intermediate',
  goal: 'muscle',
})

test('an early deload is refused while a workout runs (it would get one light day fewer)', async () => {
  const d = fresh()
  await saveProfileAndPlan(profile, d, T0)
  const plan = need(await getActivePlan(d))
  const active = await startSession({ plan, profile, units: 'metric' }, d, T0)
  await expect(startManualDeload(plan.id, d)).rejects.toBeInstanceOf(WorkoutRunningError)
  expect((await getActivePlan(d))?.manualDeloadAt).toBeUndefined()
  await logSet(active, need(active.items[0]), SET, 'work', d, T0 + 1)
  await finishSession(active.id, d, T0 + 3_600_000)
  // Afterwards it goes ahead, and the next `days` workouts are all light.
  await startManualDeload(plan.id, d)
  const flags: boolean[] = []
  for (let i = 1; i <= plan.days.length + 1; i++) {
    const p = need(await getActivePlan(d))
    const s = await startSession({ plan: p, profile, units: 'metric' }, d, T0 + i * DAY)
    flags.push(s.deload)
    await logSet(s, need(s.items[0]), SET, 'work', d, T0 + i * DAY + 1)
    await finishSession(s.id, d, T0 + i * DAY + 3_600_000)
  }
  expect(flags).toEqual([...plan.days.map(() => true), false])
})

test('a raise completed at launch while a workout already runs keeps that workout in the block', async () => {
  const d = fresh()
  await saveProfileAndPlan(profile, d, T0)
  const plan0 = need(await getActivePlan(d))
  const blockLen = plan0.days.length * (plan0.loadingWeeks + 1)
  for (let i = 0; i < blockLen; i++) {
    const plan = need(await getActivePlan(d))
    const at = T0 + i * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, d, at)
    for (const item of s.items) {
      await logSet(s, item, SET, 'work', d, at + 1)
      await setEffort(s.id, item.slotId, item.exerciseId, 'right', d)
    }
    if (i < blockLen - 1) await finishSession(s.id, d, at + 3_600_000)
    // The last one: killed between "saved" and "plan moved on".
    else
      await d.sessions.update(s.id, { status: 'done', endedAt: at + 3_600_000, restEndsAt: null })
  }
  const old = need(await getActivePlan(d))
  const at = T0 + blockLen * DAY
  // The person taps Start before the launch repair has run.
  const active = await startSession({ plan: old, profile, units: 'metric' }, d, at)
  await resumePendingAdvance(d, at + 1000)
  const raised = need(await getActivePlan(d))
  expect(raised.id).not.toBe(old.id)
  expect(raised.volumeStep).toBe(1)
  expect((await d.sessions.get(active.id))?.planId).toBe(raised.id)
  await logSet(active, need(active.items[0]), SET, 'work', d, at + 2)
  await finishSession(active.id, d, at + 3_600_000)
  const pos = blockPosition(raised, await doneCount(raised.id, d))
  expect(pos.dayIndex).toBe((active.dayIndex + 1) % raised.days.length)
})

test.each(['0', '1999-12-31', '2150-01-01T00:00:00Z'])(
  'a restore whose exportedAt is out of range (%s) can still be backed up again',
  async (exportedAt) => {
    const a = fresh()
    await saveProfileAndPlan(profile, a, T0)
    const file = await exportData(a, T0)
    const b = fresh()
    expect((await importBackup(JSON.stringify({ ...file, exportedAt }), b)).ok).toBe(true)
    const checked = await exportChecked(b, T0)
    expect(checked.ok ? 'ok' : checked.issues).toBe('ok')
  },
)

test.each([
  {
    goal: 'strength',
    experience: 'intermediate',
    daysPerWeek: 6,
    sessionMinutes: 60,
    equipment: 'gym',
  },
  { goal: 'muscle', experience: 'advanced', daysPerWeek: 4, sessionMinutes: 90, equipment: 'gym' },
  {
    goal: 'muscle',
    experience: 'intermediate',
    daysPerWeek: 5,
    sessionMinutes: 60,
    equipment: 'bodyweight',
  },
] as const)(
  'a block raise keeps every exercise already trained ($goal, $experience, $daysPerWeek d, $equipment)',
  async (fields) => {
    const d = fresh()
    const p = makeProfile(fields)
    let plan = await saveProfileAndPlan(p, d, T0)
    for (let up = nextVolumeStep(p, 0); up; up = nextVolumeStep(p, up.step)) {
      const before = new Map(plan.days.flatMap((day) => day.slots.map((s) => [s.id, s.exerciseId])))
      plan = await saveProfileAndPlan(p, d, T0, {
        volumeStep: up.step,
        raised: { by: 'x', sets: up.addedSets },
      })
      for (const s of plan.days.flatMap((day) => day.slots))
        if (before.has(s.id))
          expect(`${s.id}:${s.exerciseId}`).toBe(`${s.id}:${String(before.get(s.id))}`)
    }
  },
)

test('a workout started from a plan that a rebuild just replaced lands on the new plan', async () => {
  const d = fresh()
  const stale = await saveProfileAndPlan(profile, d, T0) // what Home still shows
  const s0 = await startSession({ plan: stale, profile, units: 'metric' }, d, T0)
  await logSet(s0, need(s0.items[0]), SET, 'work', d, T0 + 1)
  await finishSession(s0.id, d, T0 + 3_600_000)
  // The launch-time raise commits while the person taps Start with the screen's copy.
  const fresh2 = await saveProfileAndPlan(profile, d, T0 + DAY, {
    volumeStep: 1,
    raised: { by: s0.id, sets: 1 },
  })
  const s1 = await startSession({ plan: stale, profile, units: 'metric' }, d, T0 + DAY)
  expect(s1.planId).toBe(fresh2.id)
  expect(s1.dayIndex).toBe(1) // the block went on: day 2, not day 1 again
})

test('after a raise, a no-op profile edit changes no exercise', async () => {
  const d = fresh()
  const p = makeProfile({
    goal: 'muscle',
    experience: 'intermediate',
    daysPerWeek: 5,
    sessionMinutes: 45,
    equipment: 'bodyweight',
    extras: ['pullup_bar', 'band'],
  })
  await saveProfileAndPlan(p, d, T0)
  let plan = need(await getActivePlan(d))
  for (let up = nextVolumeStep(p, 0); up; up = nextVolumeStep(p, up.step))
    plan = await saveProfileAndPlan(p, d, T0, { volumeStep: up.step, raised: { by: 'x', sets: 1 } })
  const ids = (x: typeof plan) =>
    x.days.flatMap((day) => day.slots.map((s) => `${s.id}=${s.exerciseId}`))
  const edited = await saveProfileAndPlan({ ...p, weightKg: (p.weightKg ?? 70) + 1 }, d, T0)
  expect(ids(edited)).toEqual(ids(plan))
})

test('a 16-year-old logging more reps gets a reps PR, never an estimated 1RM', async () => {
  const d = fresh()
  const teen = makeProfile({ age: 16 })
  const plan = await saveProfileAndPlan(teen, d, T0)
  const a = await startSession({ plan, profile: teen, units: 'metric' }, d, T0)
  const item = need(a.items.find((i) => exercise(i.exerciseId).load === 'weight'))
  await logSet(a, item, { kg: 40, reps: 8, sec: null, rir: null }, 'work', d, T0 + 1)
  await finishSession(a.id, d, T0 + 3_600_000)
  const b = await startSession({ plan, profile: teen, units: 'metric' }, d, T0 + DAY)
  // The same lift next time (logged against its slot from the first session).
  const { pr } = await logSet(
    b,
    item,
    { kg: 40, reps: 9, sec: null, rir: null },
    'work',
    d,
    T0 + DAY + 1,
  )
  expect(pr?.kind).toBe('reps_at_weight')
})

test('weeks the app kept someone from training are paused when the block lifts', async () => {
  const d = fresh()
  const sick = makeProfile({})
  const blocked = { ...sick, health: { ...sick.health, unwell: true, screenedAt: T0 } }
  await saveProfileAndPlan(blocked, d, T0)
  const later = T0 + 20 * DAY
  await d.weekFlags.put({ week: weekKey(T0 + 7 * DAY), reason: 'travel' }) // their own choice
  await rebuildPlan({ ...blocked, health: { ...blocked.health, unwell: false } }, d, later)
  const flags = await d.weekFlags.toArray()
  const weeks = new Set([T0, T0 + 7 * DAY, T0 + 14 * DAY, later].map((t) => weekKey(t)))
  expect(new Set(flags.map((f) => f.week))).toEqual(weeks)
  expect(flags.find((f) => f.week === weekKey(T0 + 7 * DAY))?.reason).toBe('travel')
  // An ordinary edit pauses nothing.
  const e = fresh()
  await saveProfileAndPlan(sick, e, T0)
  await rebuildPlan({ ...sick, weightKg: 80 }, e, later)
  expect(await e.weekFlags.count()).toBe(0)
})

test('the week someone fell ill in, and the comeback week, still count when trained', async () => {
  const d = fresh()
  const MON = weekStart(Date.UTC(2026, 10, 4, 12)) + 10 * 3_600_000
  const ok = makeProfile({ daysPerWeek: 3 })
  await saveProfileAndPlan(ok, d, MON - 40 * DAY)
  const sessions: number[] = []
  for (let w = -4; w <= 0; w++) for (const dd of [0, 1, 2]) sessions.push(addDays(MON, w * 7 + dd))
  const fellIll = addDays(MON, 3) // after a kept Mon/Tue/Wed
  const sick = { ...ok, health: { ...ok.health, unwell: true, screenedAt: fellIll } }
  await rebuildPlan(sick, d, fellIll)
  const better = addDays(MON, 14)
  await rebuildPlan({ ...sick, health: { ...sick.health, unwell: false } }, d, better)
  for (const dd of [0, 1, 2]) sessions.push(addDays(better, dd))
  const paused = new Set((await d.weekFlags.toArray()).map((f) => f.week))
  expect(streak({ sessions, goal: 3, paused, now: addDays(better, 7) }).current).toBe(6)
})

test('re-saving health answers while still unwell keeps the whole blocked range paused', async () => {
  const d = fresh()
  const MON = weekStart(Date.UTC(2026, 10, 4, 12)) + 10 * 3_600_000
  const ok = makeProfile({ daysPerWeek: 3 })
  await saveProfileAndPlan(ok, d, MON - 40 * DAY)
  const sessions: number[] = []
  for (let w = -4; w <= -1; w++) for (const dd of [0, 1, 2]) sessions.push(addDays(MON, w * 7 + dd))
  const sick = { ...ok, health: { ...ok.health, unwell: true, screenedAt: MON } }
  await rebuildPlan(sick, d, MON)
  const reedit = addDays(MON, 10) // the health check again: screenedAt moves on
  const sick2 = { ...sick, health: { ...sick.health, screenedAt: reedit } }
  await rebuildPlan(sick2, d, reedit)
  const better = addDays(MON, 21)
  await rebuildPlan({ ...sick2, health: { ...sick2.health, unwell: false } }, d, better)
  for (const dd of [0, 1, 2]) sessions.push(addDays(better, dd))
  const paused = new Set((await d.weekFlags.toArray()).map((f) => f.week))
  expect(streak({ sessions, goal: 3, paused, now: addDays(better, 3) }).current).toBe(5)
})

test('a raise never repeats a swapped-in exercise on the same day', async () => {
  const d = fresh()
  const p = makeProfile({
    goal: 'muscle',
    experience: 'intermediate',
    daysPerWeek: 5,
    sessionMinutes: 90,
    equipment: 'gym',
  })
  const plan = await saveProfileAndPlan(p, d, T0)
  const day = need(plan.days.find((x) => x.slots.some((s) => s.id === 'd3-delt_side-1')))
  await setSlotExercise(plan.id, 'd3-delt_side-1', 'cable-lateral-raise', d)
  const up = need(nextVolumeStep(p, 0) ?? undefined)
  const raised = await saveProfileAndPlan(p, d, T0, {
    volumeStep: up.step,
    raised: { by: 'x', sets: up.addedSets },
  })
  const after = need(raised.days.find((x) => x.id === day.id))
  const ids = after.slots.map((s) => s.exerciseId)
  expect(new Set(ids).size).toBe(ids.length)
  expect(after.slots.find((s) => s.id === 'd3-delt_side-1')?.exerciseId).toBe('cable-lateral-raise')
})

test('an engine-2 plan keeps each swap on the slot it was made on, though ids were renumbered', async () => {
  // Engine 2 numbered a region's slots in display order; engine 3 numbers them by creation. Find
  // a day where the two differ and rebuild an engine-2 copy of it.
  const p = makeProfile({
    goal: 'muscle',
    experience: 'advanced',
    daysPerWeek: 4,
    sessionMinutes: 90,
  })
  const v3 = generatePlan(p, { id: 'v3', now: T0, volumeStep: 2 })
  const asV2 = {
    ...v3,
    id: 'v2',
    engineVersion: 2,
    volumeStep: 2,
    days: v3.days.map((day) => {
      const seen = new Map<string, number>()
      return {
        ...day,
        slots: day.slots.map((sl) => {
          const n = (seen.get(sl.region) ?? 0) + 1
          seen.set(sl.region, n)
          return { ...sl, id: `${day.id}-${sl.region}-${String(n)}` }
        }),
      }
    }),
  }
  const di = asV2.days.findIndex((day, i) =>
    day.slots.some((sl, j) => sl.id !== v3.days[i]?.slots[j]?.id),
  )
  if (di < 0) throw new Error('no renumbered day for this profile')
  const day = need(asV2.days[di])
  const at = day.slots.findIndex((sl, j) => sl.id !== v3.days[di]?.slots[j]?.id)
  const target = need(day.slots[at])
  const other = need(
    candidates(target.region, target.role, contextFrom(p)).find(
      (e) => !day.slots.some((s) => s.exerciseId === e.id),
    ),
  )
  day.slots[at] = { ...target, exerciseId: other.id, swapped: true }
  const d = fresh()
  await saveProfileAndPlan(p, d, T0)
  await d.plans.put(asV2)
  await d.settings.update('me', { activePlanId: 'v2' })
  const rebuilt = await rebuildPlan({ ...p, weightKg: (p.weightKg ?? 70) + 1 }, d, T0 + DAY)
  // Same day, same place in the list: still the person's swap.
  expect(rebuilt.days[di]?.slots[at]?.exerciseId).toBe(other.id)
  expect(rebuilt.days[di]?.slots[at]?.swapped).toBe(true)
})

test('a "Sirf aaj" swap in a deload keeps the deload\'s sets, it does not halve them again', async () => {
  const d = fresh()
  const plan = await saveProfileAndPlan(profile, d, T0)
  await startManualDeload(plan.id, d)
  const deloadPlan = need(await getActivePlan(d))
  const s = await startSession({ plan: deloadPlan, profile, units: 'metric' }, d, T0)
  expect(s.deload).toBe(true)
  const item = need(s.items.find((i) => i.prescription.sets >= 2))
  const other = need(
    candidates(item.region, item.role, contextFrom(profile)).find(
      (e) => !s.items.some((i) => i.exerciseId === e.id),
    ),
  )
  await swapInSession(s, deloadPlan, item.slotId, other.id, 'metric', d)
  const after = need((await d.sessions.get(s.id))?.items.find((i) => i.slotId === item.slotId))
  expect(after.exerciseId).toBe(other.id)
  expect(after.prescription.sets).toBe(item.prescription.sets)
})
