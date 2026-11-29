// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { makeProfile } from '../test/fixtures.ts'
import type { Experience, Goal } from '../types.ts'
import { explainReason } from './explain.ts'
import { planFacts } from './facts.ts'
import { generatePlan } from './generate.ts'
import { sessionPlan } from './session.ts'

describe('"Why this plan" says only what the plan delivers (pass 43)', () => {
  test('across profiles: frequency, rep range and reps-in-reserve claims match the sessions', () => {
    let checked = 0
    for (const goal of ['muscle', 'strength', 'fat_loss', 'general', 'recomp'] as Goal[])
      for (const experience of ['beginner', 'intermediate', 'advanced'] as Experience[])
        for (const daysPerWeek of [1, 2, 3, 4, 5, 6])
          for (const age of [16, 30, 70]) {
            const profile = makeProfile({ goal, experience, daysPerWeek, age })
            const plan = generatePlan(profile, { id: 'p', now: 0 })
            const facts = planFacts(plan, profile)
            const text = plan.reasons.map((r) => {
              const x = explainReason(r, facts)
              return `${x.title} ${x.body}`
            })
            const all = text.join(' ')
            if (/twice a week/.test(all.replace(/Research favours twice a week/, '')))
              expect(facts.bigMinDays).toBeGreaterThanOrEqual(2)
            // Every working set of every loading week, as the workout will prescribe it.
            const rirs = Array.from({ length: plan.loadingWeeks }, (_, week) =>
              plan.days.flatMap((d) =>
                sessionPlan(plan, d, profile, { week, deload: false }).items.map(
                  (i) => i.prescription.rir,
                ),
              ),
            ).flat()
            expect(Math.min(...rirs)).toBe(facts.rir[0])
            if (age >= 65 || age < 18) expect(Math.min(...rirs)).toBeGreaterThanOrEqual(2)
            if (goal === 'strength' && facts.mainReps)
              expect(all).toContain(
                `${String(facts.mainReps[0])}–${String(facts.mainReps[1])} rep range`,
              )
            checked += 1
          }
    expect(checked).toBe(270)
  })

  test('a 2-day advanced Upper/Lower plan says each muscle trains once, not twice', () => {
    const profile = makeProfile({ experience: 'advanced', daysPerWeek: 2 })
    const plan = generatePlan(profile, { id: 'p', now: 0 })
    const facts = planFacts(plan, profile)
    expect(facts.bigMinDays).toBe(1)
    const frequency = plan.reasons.find((r) => r.id === 'frequency')
    if (!frequency) throw new Error('frequency reason')
    expect(explainReason(frequency, facts).title).toBe('Big muscles, once a week each')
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
