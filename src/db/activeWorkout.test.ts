// Plan changes and restores that happen while a workout is in progress (pass 35).
import { afterEach, expect, test } from 'vitest'
import { nextVolumeStep } from '../core/engine/blocks.ts'
import { weekKey } from '../core/dates.ts'
import { exercise } from '../core/engine/candidates.ts'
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
  startManualDeload,
  startSession,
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
