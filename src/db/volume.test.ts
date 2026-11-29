// Volume progression across training blocks (ADR-026).
import { afterEach, describe, expect, test } from 'vitest'
import { contextFrom } from '../core/engine/context.ts'
import { guaranteedCoverage } from '../core/engine/coverage.ts'
import { nextVolumeStep, trainsMore, weeklySets } from '../core/engine/blocks.ts'
import { explainReason } from '../core/engine/explain.ts'
import { generatePlan } from '../core/engine/generate.ts'
import { blockPosition } from '../core/engine/session.ts'
import { groupSets, maxVolumeStep, volumeCanGrow } from '../core/engine/volume.ts'
import { makeProfile, SOME_FACTS } from '../core/test/fixtures.ts'
import type { Effort, Profile } from '../core/types.ts'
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
} from './repo.ts'

let n = 0
const dbs: AppDB[] = []
const fresh = () => {
  const d = openDb(`vol-${String(++n)}-${String(Date.now())}`)
  dbs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.delete()))
})
const T0 = Date.UTC(2026, 10, 2, 12)
const DAY = 86_400_000

// 90-minute sessions have room for more sets; shorter ones often don't (ADR-026).
const lifter = (over: Partial<Profile> = {}) =>
  makeProfile({
    daysPerWeek: 3,
    sessionMinutes: 90,
    experience: 'intermediate',
    goal: 'muscle',
    ...over,
  })

/** Trains `count` sessions, rating every exercise with `effort(i)` (null = not rated). */
async function train(
  d: AppDB,
  profile: Profile,
  count: number,
  effort: (i: number) => Effort | null,
) {
  let last = ''
  for (let i = 0; i < count; i++) {
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const at = T0 + (await d.sessions.count()) * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, d, at)
    for (const item of s.items) {
      await logSet(s, item, { kg: 20, reps: 10, sec: null, rir: null }, 'work', d, at + 60_000)
      const e = effort(i)
      if (e) await setEffort(s.id, item.slotId, item.exerciseId, e, d)
    }
    await finishSession(s.id, d, at + 3_600_000)
    last = s.id
  }
  return last
}

describe('volume rules', () => {
  test('one set per step, clamped to the table max', () => {
    const ctx = contextFrom(lifter())
    expect(groupSets(ctx)).toBe(10)
    expect(groupSets(ctx, 1)).toBe(11)
    expect(maxVolumeStep(ctx)).toBe(6)
    expect(groupSets(ctx, 99)).toBe(16)
    const plan = generatePlan(lifter(), { id: 'p', now: 0, volumeStep: 2 })
    expect(plan.volumeStep).toBe(2)
    const base = generatePlan(lifter(), { id: 'p', now: 0 })
    expect(base.volumeStep).toBeUndefined()
    expect(plan.targets.quads ?? 0).toBeGreaterThan(base.targets.quads ?? 0)
    const reason = plan.reasons.find((r) => r.id === 'volume')
    if (!reason) throw new Error('volume reason')
    // "Why this plan" reports the sets the plan really adds, not the raised target.
    const extra = weeklySets(plan) - weeklySets(base)
    expect(extra).toBeGreaterThan(0)
    expect(explainReason(reason, SOME_FACTS).body).toContain(
      `${String(extra)} more working sets a week`,
    )
    // The headline never claims the raised target as if it were delivered.
    const baseReason = base.reasons.find((r) => r.id === 'volume')
    if (!baseReason) throw new Error('volume reason')
    expect(explainReason(reason, SOME_FACTS).title).toBe(
      explainReason(baseReason, SOME_FACTS).title,
    )
  })

  test('a step must really train more; full sessions do not pretend to grow', () => {
    // 60 minutes, 3 days: every minute is already used.
    const full = lifter({ sessionMinutes: 60 })
    expect(nextVolumeStep(full, 0)).toBeNull()
    const roomy = lifter()
    const up = nextVolumeStep(roomy, 0)
    if (!up) throw new Error('a 90-minute plan has room to grow')
    expect(up.addedSets).toBeGreaterThan(0)
    const base = generatePlan(roomy, { id: 'a', now: 0 })
    const next = generatePlan(roomy, { id: 'b', now: 0, volumeStep: up.step })
    expect(trainsMore(base, next, roomy)).toBe(true)
    expect(trainsMore(next, base, roomy)).toBe(false)
    expect(trainsMore(base, base, roomy)).toBe(false)
    // Even if a step is stored, a full plan never claims sets it does not have.
    const stored = generatePlan(full, { id: 'c', now: 0, volumeStep: 3 })
    expect(weeklySets(stored)).toBe(weeklySets(generatePlan(full, { id: 'd', now: 0 })))
    const w = stored.reasons.find((x) => x.id === 'volume')
    if (!w) throw new Error('volume reason')
    expect(explainReason(w, SOME_FACTS).body).not.toMatch(/more working set/)
  })

  test('a higher step never trains any muscle less, and never adds a time warning', () => {
    const goals = ['muscle', 'strength', 'general', 'fat_loss', 'recomp'] as const
    for (const goal of goals)
      for (const minutes of [30, 45, 60, 75, 90] as const)
        for (const daysPerWeek of [2, 3, 4, 5, 6]) {
          const p = lifter({ goal, sessionMinutes: minutes, daysPerWeek, experience: 'advanced' })
          const ctx = contextFrom(p)
          let prev = generatePlan(p, { id: 'a', now: 0 })
          for (let k = 1; k <= maxVolumeStep(ctx); k++) {
            const next = generatePlan(p, { id: 'a', now: 0, volumeStep: k })
            expect(weeklySets(next)).toBeGreaterThanOrEqual(weeklySets(prev))
            const before = guaranteedCoverage(prev, ctx)
            const after = guaranteedCoverage(next, ctx)
            for (const [r, v] of Object.entries(before))
              expect(after[r as keyof typeof after] ?? 0).toBeGreaterThanOrEqual(v - 1e-9)
            const tight = (x: typeof next) => x.warnings.some((w) => w.id === 'time_tight')
            if (tight(next)) expect(tight(prev)).toBe(true)
            prev = next
          }
        }
  }, 120_000)

  test('beginners and the safety modes never grow volume', () => {
    expect(volumeCanGrow(contextFrom(lifter({ experience: 'beginner' })))).toBe(false)
    expect(volumeCanGrow(contextFrom(lifter({ age: 16 })))).toBe(false)
    expect(volumeCanGrow(contextFrom(lifter({ age: 70 })))).toBe(false)
    const beginner = generatePlan(lifter({ experience: 'beginner' }), {
      id: 'p',
      now: 0,
      volumeStep: 3,
    })
    expect(beginner.volumeStep).toBeUndefined()
  })
})

describe('advancing a block', () => {
  // Intermediate, 3 days: 5 loading weeks + 1 deload = 18 sessions per block.
  test('a recovered block adds a step, keeps the block position, and tells the summary', async () => {
    const d = fresh()
    const profile = lifter()
    await saveProfileAndPlan(profile, d, T0)
    const last = await train(d, profile, 18, () => 'right')
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    expect(plan.volumeStep).toBeGreaterThanOrEqual(1)
    expect(plan.volumeRaised?.by).toBe(last)
    expect(plan.volumeRaised?.sets).toBeGreaterThan(0)
    const step = plan.volumeStep
    expect(blockPosition(plan, await doneCount(plan.id, d))).toMatchObject({ block: 1, week: 0 })
    // Nothing more happens mid-block, and profile edits keep the earned step.
    await train(d, profile, 1, () => 'right')
    await saveProfileAndPlan({ ...profile, weightKg: 80 }, d, T0 + 40 * DAY)
    expect((await getActivePlan(d))?.volumeStep).toBe(step)
    // The summary card belongs to the session that earned it; a later rebuild drops it.
    expect((await getActivePlan(d))?.volumeRaised).toBeUndefined()
    // A new goal starts from that goal's own start.
    await saveProfileAndPlan({ ...profile, goal: 'strength' }, d, T0 + 41 * DAY)
    expect((await getActivePlan(d))?.volumeStep).toBeUndefined()
  })

  test('a block with many failed exercises does not add volume', async () => {
    const d = fresh()
    const profile = lifter()
    await saveProfileAndPlan(profile, d, T0)
    await train(d, profile, 18, (i) => (i % 3 === 0 ? 'fail' : 'right'))
    expect((await getActivePlan(d))?.volumeStep).toBeUndefined()
  })

  test('beginners progress load, not volume', async () => {
    const d = fresh()
    const profile = lifter({ experience: 'beginner' })
    await saveProfileAndPlan(profile, d, T0)
    // Beginner, 3 days: 6 + 1 weeks = 21 sessions.
    await train(d, profile, 21, () => 'right')
    expect((await getActivePlan(d))?.volumeStep).toBeUndefined()
  })

  test('an early "I\'m wrecked" deload means the block was not recovered from', async () => {
    const d = fresh()
    const profile = lifter()
    await saveProfileAndPlan(profile, d, T0)
    await train(d, profile, 7, () => 'right')
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    await startManualDeload(plan.id, d)
    // 3 deload sessions; the third completes the (shortened) block.
    await train(d, profile, 3, () => 'right')
    const after = await getActivePlan(d)
    if (!after) throw new Error('no plan')
    expect(blockPosition(after, await doneCount(after.id, d)).blockJustCompleted).toBe(true)
    expect(after.volumeStep).toBeUndefined()
  })

  test("a rebuild in the middle of a block keeps the block's ratings in the check", async () => {
    const d = fresh()
    const profile = lifter()
    await saveProfileAndPlan(profile, d, T0)
    await train(d, profile, 15, () => 'fail') // every loading session failed
    // Deload week: the user edits their body weight, which rebuilds and carries the block.
    await saveProfileAndPlan({ ...profile, weightKg: 76 }, d, T0 + 16 * DAY)
    await train(d, profile, 3, () => 'right')
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    expect(blockPosition(plan, await doneCount(plan.id, d)).blockJustCompleted).toBe(true)
    expect(plan.volumeStep).toBeUndefined()
  })

  test('no ratings, no evidence, no raise', async () => {
    const d = fresh()
    const profile = lifter()
    await saveProfileAndPlan(profile, d, T0)
    await train(d, profile, 18, () => null)
    expect((await getActivePlan(d))?.volumeStep).toBeUndefined()
  })

  test('full sessions stay as they are even after a recovered block', async () => {
    const d = fresh()
    const profile = lifter({ sessionMinutes: 60 })
    await saveProfileAndPlan(profile, d, T0)
    await train(d, profile, 18, () => 'right')
    expect((await getActivePlan(d))?.volumeStep).toBeUndefined()
  })

  test('a double-tapped finish rebuilds once', async () => {
    const d = fresh()
    const profile = lifter()
    await saveProfileAndPlan(profile, d, T0)
    await train(d, profile, 17, () => 'right')
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const at = T0 + 30 * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, d, at)
    const item = s.items[0]
    if (!item) throw new Error('empty session')
    await logSet(s, item, { kg: 20, reps: 10, sec: null, rir: null }, 'work', d, at + 60_000)
    const plansBefore = await d.plans.count()
    await Promise.all([finishSession(s.id, d, at + 1), finishSession(s.id, d, at + 2)])
    expect(await d.plans.count()).toBe(plansBefore + 1)
    expect((await getActivePlan(d))?.volumeRaised?.by).toBe(s.id)
  })
})

test('a kill between "workout saved" and "plan moved on" is repaired on the next launch', async () => {
  const d = fresh()
  const profile = lifter()
  await saveProfileAndPlan(profile, d, T0)
  await train(d, profile, 17, () => 'right')
  // The 18th session (end of the block) is saved as done, then the app dies before advanceBlock.
  const plan = await getActivePlan(d)
  if (!plan) throw new Error('no plan')
  const at = T0 + 40 * DAY
  const s = await startSession({ plan, profile, units: 'metric' }, d, at)
  for (const item of s.items) {
    await logSet(s, item, { kg: 20, reps: 10, sec: null, rir: null }, 'work', d, at + 60_000)
    await setEffort(s.id, item.slotId, item.exerciseId, 'right', d)
  }
  await d.sessions.update(s.id, { status: 'done', endedAt: at + 3_600_000, restEndsAt: null })
  expect((await getActivePlan(d))?.volumeStep).toBeUndefined()
  // Next launch:
  await resumePendingAdvance(d, at + 7_200_000)
  const after = await getActivePlan(d)
  expect(after?.volumeStep).toBeGreaterThanOrEqual(1)
  expect(after?.volumeRaised?.by).toBe(s.id)
  // Idempotent: another launch changes nothing.
  const plans = await d.plans.count()
  await resumePendingAdvance(d, at + 9_000_000)
  expect(await d.plans.count()).toBe(plans)
})

test('a rebuild or an early deload after a cut-short finish completes the owed raise first', async () => {
  for (const action of ['rebuild', 'deload'] as const) {
    const d = fresh()
    const profile = lifter()
    await saveProfileAndPlan(profile, d, T0)
    await train(d, profile, 17, () => 'right')
    const plan = await getActivePlan(d)
    if (!plan) throw new Error('no plan')
    const at = T0 + 40 * DAY
    const s = await startSession({ plan, profile, units: 'metric' }, d, at)
    for (const item of s.items) {
      await logSet(s, item, { kg: 20, reps: 10, sec: null, rir: null }, 'work', d, at + 60_000)
      await setEffort(s.id, item.slotId, item.exerciseId, 'right', d)
    }
    // Saved as done, but the plan update never ran (error or kill).
    await d.sessions.update(s.id, { status: 'done', endedAt: at + 3_600_000, restEndsAt: null })
    if (action === 'rebuild') await rebuildPlan({ ...profile, weightKg: 80 }, d, at + 7_200_000)
    else await startManualDeload(plan.id, d)
    const after = await getActivePlan(d)
    expect(after?.volumeStep, action).toBeGreaterThanOrEqual(1)
    if (action === 'deload') expect(after?.manualDeloadAt, action).toBeDefined()
  }
})

test("a failing owed raise never blocks the person's own rebuild", async () => {
  const d = fresh()
  const profile = lifter()
  await saveProfileAndPlan(profile, d, T0)
  await train(d, profile, 17, () => 'right')
  const plan = await getActivePlan(d)
  if (!plan) throw new Error('no plan')
  const at = T0 + 40 * DAY
  const s = await startSession({ plan, profile, units: 'metric' }, d, at)
  for (const item of s.items) {
    await logSet(s, item, { kg: 20, reps: 10, sec: null, rir: null }, 'work', d, at + 60_000)
    await setEffort(s.id, item.slotId, item.exerciseId, 'right', d)
  }
  await d.sessions.update(s.id, { status: 'done', endedAt: at + 3_600_000, restEndsAt: null })
  // The raise's plan write fails once (e.g. storage hiccup).
  let failOnce = true
  d.plans.hook('creating', () => {
    if (failOnce) {
      failOnce = false
      throw new Error('disk hiccup')
    }
  })
  await rebuildPlan({ ...profile, weightKg: 81 }, d, at + 7_200_000)
  expect((await d.profile.get('me'))?.weightKg).toBe(81) // the person's edit went through
})
