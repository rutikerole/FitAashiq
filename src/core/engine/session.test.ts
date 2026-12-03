// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { makeProfile, SOME_FACTS } from '../test/fixtures.ts'
import { exclusionReason, exercise } from './candidates.ts'
import { contextFrom } from './context.ts'
import { explainReason, explainTarget, explainWarning } from './explain.ts'
import { generatePlan } from './generate.ts'
import { generalWarmup } from './prescribe.ts'
import { blockPosition, plannedMinutes, sessionPlan } from './session.ts'
import type { EquipmentBase, EquipmentId, Experience, Goal, SessionMinutes } from '../types.ts'

const profile = makeProfile({ daysPerWeek: 3, experience: 'intermediate' })
const plan = generatePlan(profile, { id: 'p', now: 0 })

describe('blockPosition (ADR-008)', () => {
  test('rotates days and deloads after the loading weeks', () => {
    // intermediate: 5 loading weeks + 1 deload, 3 days a week = 18-session blocks
    expect(blockPosition(plan, 0)).toMatchObject({ block: 0, week: 0, deload: false, dayIndex: 0 })
    expect(blockPosition(plan, 4)).toMatchObject({ week: 1, dayIndex: 1 })
    expect(blockPosition(plan, 15)).toMatchObject({ week: 5, deload: true })
    expect(blockPosition(plan, 18)).toMatchObject({
      block: 1,
      week: 0,
      deload: false,
      blockJustCompleted: true,
    })
  })

  test('an early deload in a later block keeps the blocks already done', () => {
    // 18-session blocks: session 40 is block 2, week 1. Deload there, then block 3 starts.
    const p = { ...plan, manualDeloadAt: 40 }
    expect(blockPosition(p, 40)).toMatchObject({ block: 2, deload: true })
    expect(blockPosition(p, 43)).toMatchObject({
      block: 3,
      week: 0,
      deload: false,
      blockJustCompleted: true,
    })
    expect(blockPosition(p, 43 + 18)).toMatchObject({ block: 4, blockJustCompleted: true })
  })

  test('a second early deload keeps counting from the shifted block boundaries', () => {
    // First early deload at 5: block 1 starts at 8. A second one at 8 must stay in block 1.
    const second = { ...plan, manualDeloadAt: 8, manualDeloadBlock: 1 }
    expect(blockPosition(second, 8)).toMatchObject({ block: 1, deload: true })
    expect(blockPosition(second, 11)).toMatchObject({ block: 2, week: 0, blockJustCompleted: true })
  })

  test('a manual deload takes one rotation, then a fresh block starts', () => {
    const p = { ...plan, manualDeloadAt: 7 }
    expect(blockPosition(p, 6).deload).toBe(false)
    expect(blockPosition(p, 7).deload).toBe(true)
    expect(blockPosition(p, 9).deload).toBe(true)
    expect(blockPosition(p, 10)).toMatchObject({
      deload: false,
      week: 0,
      block: 1,
      blockJustCompleted: true,
    })
  })
})

describe('sessionPlan', () => {
  const day = plan.days[0]
  if (!day) throw new Error('no day')

  test('keeps the chosen exercises and prescribes from the chosen exercise', () => {
    const s = sessionPlan(plan, day, profile, { week: 0, deload: false })
    expect(s.items.map((i) => i.exerciseId)).toEqual(day.slots.map((x) => x.exerciseId))
    expect(s.items[0]?.prescription.rir).toBe(3)
  })

  test('"Aaj ghar pe": re-picks for bodyweight, keeps regions, never invents exercises', () => {
    const s = sessionPlan(plan, day, profile, {
      week: 0,
      deload: false,
      equipment: { base: 'bodyweight', extras: [] },
    })
    const ctx = {
      ...contextFrom(profile),
      base: 'bodyweight' as const,
      equipment: new Set<never>(),
    }
    for (const item of s.items) {
      expect(exclusionReason(exercise(item.exerciseId), ctx)).toBeNull()
      expect(exercise(item.exerciseId).targets[item.region]).toBe(1)
    }
    expect(s.items.length + s.skipped.length).toBe(day.slots.length)
  })

  test('deload halves sets and sets RIR 4', () => {
    const s = sessionPlan(plan, day, profile, { week: 5, deload: true })
    const slot = day.slots[0]
    expect(s.items[0]?.prescription.sets).toBe(Math.ceil((slot?.sets ?? 0) / 2))
    expect(s.items[0]?.prescription.rir).toBe(4)
  })
})

describe('explanations', () => {
  test('every reason and warning renders non-empty text', () => {
    const plans = [
      plan,
      generatePlan(makeProfile({ age: 15, daysPerWeek: 6, injuries: ['knee'] }), {
        id: 'a',
        now: 0,
      }),
      generatePlan(makeProfile({ age: 70, equipment: 'bodyweight' }), { id: 'b', now: 0 }),
      generatePlan(
        makeProfile({
          daysPerWeek: 1,
          sessionMinutes: 30,
          health: {
            clearanceAdvised: true,
            locked: false,
            pregnant: false,
            unwell: false,
            clearedAt: null,
            screenedAt: 0,
          },
        }),
        { id: 'c', now: 0 },
      ),
    ]
    for (const p of plans) {
      for (const r of p.reasons)
        expect(explainReason(r, SOME_FACTS).body.length).toBeGreaterThan(20)
      for (const w of p.warnings) expect(explainWarning(w).title.length).toBeGreaterThan(5)
    }
    expect(plans[1]?.reasons.map((r) => r.id)).toEqual(
      expect.arrayContaining(['youth', 'injuries', 'age_days_cap']),
    )
    expect(plans[3]?.reasons.map((r) => r.id)).toContain('conservative')
  })

  test('progression "Kyun?" text exists for every rule', () => {
    const rules = [
      'calibrate',
      'add_load',
      'add_rep',
      'rep_ceiling',
      'hold',
      'reduce_load',
      'harder_variation',
      'add_time',
      'deload',
    ] as const
    for (const rule of rules)
      expect(
        explainTarget(
          { kg: 60, value: 8, rule, params: { step: 2.5, from: 60, name: 'X', add: 5, reps: 12 } },
          'metric',
          'reps',
        ).length,
      ).toBeGreaterThan(20)
  })
})

describe('planBlocker (ADR-010)', () => {
  const health = {
    clearanceAdvised: true,
    locked: false,
    pregnant: false,
    unwell: false,
    clearedAt: null,
    screenedAt: 0,
  }
  test('chest pain / fainting locks until clearance; pregnancy needs clearance; under-13 blocked', async () => {
    const { planBlocker } = await import('./context.ts')
    expect(planBlocker(makeProfile({ age: 12 }))).toBe('too_young')
    expect(planBlocker(makeProfile({ health: { ...health, locked: true } }))).toBe('locked')
    expect(
      planBlocker(makeProfile({ health: { ...health, locked: true, clearedAt: 1 } })),
    ).toBeNull()
    expect(planBlocker(makeProfile({ health: { ...health, pregnant: true } }))).toBe(
      'pregnancy_clearance',
    )
    expect(planBlocker(makeProfile({ health }))).toBeNull() // conservative, but not blocked
  })
})

describe('"Aaj ghar pe" sessions fit the time the day was planned for (pass 44)', () => {
  test('re-picked at home, every session stays within budget; gym sessions are timed alike', () => {
    const kits: [EquipmentBase, EquipmentId[]][] = [
      ['bodyweight', []],
      ['bodyweight', ['band']],
      ['bodyweight', ['pullup_bar']],
      ['home', []],
      ['home', ['band']],
    ]
    let sessions = 0
    for (const goal of ['muscle', 'strength', 'general'] as Goal[])
      for (const experience of ['beginner', 'intermediate', 'advanced'] as Experience[])
        for (const daysPerWeek of [2, 3, 5])
          for (const sessionMinutes of [30, 45, 60, 90] as SessionMinutes[])
            for (const age of [30, 70]) {
              const p = makeProfile({ goal, experience, daysPerWeek, sessionMinutes, age })
              const plan = generatePlan(p, { id: 'p', now: 0 })
              const budget = sessionMinutes - generalWarmup(sessionMinutes, age >= 50)
              for (const d of plan.days) {
                const gym = sessionPlan(plan, d, p, { week: 0, deload: false }).items
                expect(plannedMinutes(gym, plan.goal, sessionMinutes)).toBeLessThanOrEqual(
                  budget + 1e-9,
                )
                for (const [base, extras] of kits) {
                  const home = sessionPlan(plan, d, p, {
                    week: 0,
                    deload: false,
                    equipment: { base, extras },
                  }).items
                  const m = plannedMinutes(home, plan.goal, sessionMinutes)
                  if (home.some((i) => i.prescription.sets > 1))
                    expect(m).toBeLessThanOrEqual(budget + 1e-9)
                  // Accessories are trimmed before any compound loses a set.
                  const planned = new Map(d.slots.map((s) => [s.id, s.sets]))
                  const trimmed = (i: (typeof home)[number]) =>
                    i.prescription.sets < (planned.get(i.slotId) ?? 0)
                  if (home.some((i) => i.role !== 'accessory' && trimmed(i)))
                    for (const i of home.filter((x) => x.role === 'accessory'))
                      expect(i.prescription.sets).toBe(1)
                  sessions += 1
                }
              }
            }
    expect(sessions).toBeGreaterThan(3000)
  })
})

test('the "Kyun?" sheet marks a dumbbell pair’s weights per hand (pass 84)', () => {
  const t = { rule: 'add_load', params: { step: 2 } } as unknown as Parameters<
    typeof explainTarget
  >[0]
  expect(explainTarget(t, 'metric', 'reps', true)).toContain('goes up by 2 kg per hand')
  expect(explainTarget(t, 'metric', 'reps')).toContain('goes up by 2 kg.')
})
