// What a plan really does, measured from the sessions it produces (ADR-003: derived, never
// stored). "Why this plan" states these, so it can never promise what the plan doesn't deliver.
import { REGIONS } from '../data/regions.ts'
import type { MuscleGroup, Plan, Profile } from '../types.ts'
import { sessionPlan } from './session.ts'

export interface PlanFacts {
  /** Fewest training days a week any big group (chest, back, legs, shoulders) gets. */
  bigMinDays: number
  /** Rep range of the main lifts in the first week, if the plan has any. */
  mainReps: readonly [number, number] | null
  /** Reps in reserve across every working set of every loading week. */
  rir: readonly [number, number]
}

const BIG: readonly (readonly MuscleGroup[])[] = [
  ['chest'],
  ['back'],
  ['shoulders'],
  ['quads', 'hamstrings', 'glutes'], // "legs"
]
const groupOf = new Map(REGIONS.map((r) => [r.id, r.group]))

export function planFacts(plan: Plan, profile: Profile): PlanFacts {
  const bigMinDays = Math.min(
    ...BIG.map(
      (groups) =>
        plan.days.filter((d) =>
          d.slots.some((s) => groups.includes(groupOf.get(s.region) ?? 'core')),
        ).length,
    ),
  )
  let mainReps: [number, number] | null = null
  let rir: [number, number] | null = null
  for (let week = 0; week < plan.loadingWeeks; week++)
    for (const day of plan.days)
      for (const item of sessionPlan(plan, day, profile, { week, deload: false }).items) {
        const { range, rir: r } = item.prescription
        rir = rir ? [Math.min(rir[0], r), Math.max(rir[1], r)] : [r, r]
        if (week === 0 && item.role === 'main')
          mainReps = mainReps
            ? [Math.min(mainReps[0], range[0]), Math.max(mainReps[1], range[1])]
            : [range[0], range[1]]
      }
  return { bigMinDays, mainReps, rir: rir ?? [2, 3] }
}
