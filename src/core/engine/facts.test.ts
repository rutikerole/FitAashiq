// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { REGIONS } from '../data/regions.ts'
import { makeProfile } from '../test/fixtures.ts'
import type { EquipmentBase, Experience, Goal, MuscleGroup, SessionMinutes } from '../types.ts'
import { exercise } from './candidates.ts'
import { explainReason } from './explain.ts'
import { planFacts } from './facts.ts'
import { generatePlan } from './generate.ts'
import { sessionPlan } from './session.ts'

const groupOf = new Map(REGIONS.map((r) => [r.id, r.group]))
const LEGS: MuscleGroup[] = ['quads', 'hamstrings', 'glutes']

describe('"Why this plan" says only what the plan delivers (passes 43–44)', () => {
  test('every claim is checked against the sessions themselves, across profiles and kits', () => {
    let checked = 0
    for (const goal of ['muscle', 'strength', 'general'] as Goal[])
      for (const experience of ['beginner', 'intermediate', 'advanced'] as Experience[])
        for (const daysPerWeek of [1, 2, 3, 4, 6])
          for (const sessionMinutes of [30, 60, 90] as SessionMinutes[])
            for (const equipment of ['gym', 'home', 'bodyweight'] as EquipmentBase[])
              for (const age of [16, 30, 70]) {
                const profile = makeProfile({
                  goal,
                  experience,
                  daysPerWeek,
                  sessionMinutes,
                  equipment,
                  age,
                  extras: equipment === 'bodyweight' ? ['pullup_bar'] : [],
                })
                const plan = generatePlan(profile, { id: 'p', now: 0 })
                const facts = planFacts(plan, profile)
                const all = plan.reasons
                  .map((r) => {
                    const x = explainReason(r, facts)
                    return `${x.title} ${x.body}`
                  })
                  .join(' ')
                const weeks = Array.from({ length: plan.loadingWeeks }, (_, week) =>
                  plan.days.map(
                    (d) => sessionPlan(plan, d, profile, { week, deload: false }).items,
                  ),
                )
                const week1 = weeks[0] ?? []
                const items = weeks.flat(2)
                const days = (groups: MuscleGroup[]) =>
                  week1.filter((d) =>
                    d.some((i) => groups.includes(groupOf.get(i.region) ?? 'core')),
                  ).length
                const groupDays = [['chest'], ['back'], LEGS, ['shoulders']].map((g) =>
                  days(g as MuscleGroup[]),
                )
                if (
                  /twice a week/.test(
                    all.replace(/Research favours twice a week|not yet twice a week/g, ''),
                  )
                )
                  expect(Math.min(...groupDays)).toBeGreaterThanOrEqual(2)
                if (/every big muscle/.test(all))
                  expect(Math.min(...groupDays)).toBeGreaterThanOrEqual(1)
                if (/weighted lifts at 8\+ reps/.test(all))
                  for (const i of week1.flat())
                    if (exercise(i.exerciseId).load === 'weight')
                      expect(i.prescription.range[0]).toBeGreaterThanOrEqual(8)
                const rirs = items.map((i) => i.prescription.rir)
                expect(all).toContain(
                  `${String(Math.min(...rirs))}${Math.min(...rirs) === Math.max(...rirs) ? '' : `–${String(Math.max(...rirs))}`} reps before failure`,
                )
                if (age >= 65 || age < 18) expect(Math.min(...rirs)).toBeGreaterThanOrEqual(2)
                const mains = week1.flat().filter((i) => i.role === 'main')
                const weighted = week1.flat().some((i) => exercise(i.exerciseId).load === 'weight')
                if (!weighted)
                  expect(all).not.toMatch(/weight goes up|lighter weights|comes down 10%/)
                const timed = week1.flat().some((i) => exercise(i.exerciseId).load === 'time')
                if (!timed) expect(all).not.toMatch(/timed holds/i)
                if (goal === 'strength' && mains.length > 0) {
                  const lo = Math.min(...mains.map((i) => i.prescription.range[0]))
                  const hi = Math.max(...mains.map((i) => i.prescription.range[1]))
                  expect(all).toContain(
                    `Main lifts: ${lo === hi ? String(lo) : `${String(lo)}–${String(hi)}`} reps`,
                  )
                }
                checked += 1
              }
    expect(checked).toBe(1215)
  }, 120_000)

  test('a 2-day advanced Upper/Lower plan says how often each muscle really trains', () => {
    const profile = makeProfile({ experience: 'advanced', daysPerWeek: 2 })
    const plan = generatePlan(profile, { id: 'p', now: 0 })
    const facts = planFacts(plan, profile)
    expect(facts.bigMinDays).toBe(1)
    const frequency = plan.reasons.find((r) => r.id === 'frequency')
    if (!frequency) throw new Error('frequency reason')
    const x = explainReason(frequency, facts)
    expect(x.title).toBe('Big muscles, not yet twice a week')
    expect(x.body).toMatch(/chest 1×, back 1×, legs 1× and shoulders 1×/)
  })

  test('a timed hold (a plank swapped in) is never counted as a rep range', () => {
    const profile = makeProfile({ goal: 'strength', daysPerWeek: 4 })
    const plan = generatePlan(profile, { id: 'p', now: 0 })
    const day = plan.days.find((d) => d.slots.some((s) => s.region === 'abs'))
    const slot = day?.slots.find((s) => s.region === 'abs')
    if (!day || !slot) throw new Error('no abs slot in the plan')
    const withPlank = {
      ...plan,
      days: plan.days.map((d) =>
        d === day
          ? {
              ...d,
              slots: d.slots.map((s) =>
                s === slot ? { ...s, exerciseId: 'plank', swapped: true } : s,
              ),
            }
          : d,
      ),
    }
    const facts = planFacts(withPlank, profile)
    expect(facts.otherReps?.[1] ?? 0).toBeLessThan(40)
  })

  test('65+: no set to failure, isolation included, and no rep range the plan breaks', () => {
    const profile = makeProfile({ age: 70, experience: 'intermediate' })
    const plan = generatePlan(profile, { id: 'p', now: 0 })
    expect(planFacts(plan, profile).rir[0]).toBeGreaterThanOrEqual(2)
    const older = plan.reasons.find((r) => r.id === 'older')
    if (!older) throw new Error('older reason')
    expect(explainReason(older, planFacts(plan, profile)).body).not.toMatch(/8–15/)
  })
})
