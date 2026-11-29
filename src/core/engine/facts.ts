// What a plan really does, measured from the sessions it produces (ADR-003: derived, never
// stored). "Why this plan" states these, so it can never promise what the plan doesn't deliver.
import { REGIONS } from '../data/regions.ts'
import type { MuscleGroup, Plan, Profile } from '../types.ts'
import { exercise } from './candidates.ts'
import { sessionPlan } from './session.ts'

export type BigGroup = 'chest' | 'back' | 'legs' | 'shoulders'

export interface PlanFacts {
  /** Training days a week each big group gets (legs: quads, hamstrings or glutes). */
  groupDays: Readonly<Record<BigGroup, number>>
  /** Fewest days a week any big group gets. */
  bigMinDays: number
  /** Rep range of the main lifts in the first week, if the plan has any (timed holds excluded). */
  mainReps: readonly [number, number] | null
  /** Rep range of every other lift in the first week, if any (timed holds excluded). */
  otherReps: readonly [number, number] | null
  /** Weighted lifts never go below this many reps (a youth / 65+ / light-start floor), if all do. */
  weightedMinReps: number | null
  /** Reps in reserve across every working set of every loading week. */
  rir: readonly [number, number]
  /** How the plan's lifts are loaded: weights, bodyweight reps, timed holds (week one). */
  loads: Readonly<{ weight: number; reps: number; time: number }>
}

const BIG: Readonly<Record<BigGroup, readonly MuscleGroup[]>> = {
  chest: ['chest'],
  back: ['back'],
  legs: ['quads', 'hamstrings', 'glutes'],
  shoulders: ['shoulders'],
}
const groupOf = new Map(REGIONS.map((r) => [r.id, r.group]))

const widen = (r: [number, number] | null, lo: number, hi: number): [number, number] =>
  r ? [Math.min(r[0], lo), Math.max(r[1], hi)] : [lo, hi]

export function planFacts(plan: Plan, profile: Profile): PlanFacts {
  const groupDays = Object.fromEntries(
    (Object.keys(BIG) as BigGroup[]).map((g) => [
      g,
      plan.days.filter((d) => d.slots.some((s) => BIG[g].includes(groupOf.get(s.region) ?? 'core')))
        .length,
    ]),
  ) as Record<BigGroup, number>
  let mainReps: [number, number] | null = null
  let otherReps: [number, number] | null = null
  let weightedMin: number | null = null
  let rir: [number, number] | null = null
  const loads = { weight: 0, reps: 0, time: 0 }
  for (let week = 0; week < plan.loadingWeeks; week++)
    for (const day of plan.days)
      for (const item of sessionPlan(plan, day, profile, { week, deload: false }).items) {
        const { range, rir: r } = item.prescription
        rir = widen(rir, r, r)
        if (week > 0) continue
        const load = exercise(item.exerciseId).load
        loads[load] += 1
        // A timed hold's range is in seconds: it is not a rep range.
        if (load === 'time') continue
        if (item.role === 'main') mainReps = widen(mainReps, range[0], range[1])
        else otherReps = widen(otherReps, range[0], range[1])
        if (load === 'weight') weightedMin = Math.min(weightedMin ?? Infinity, range[0])
      }
  return {
    groupDays,
    bigMinDays: Math.min(...Object.values(groupDays)),
    mainReps,
    otherReps,
    weightedMinReps: weightedMin,
    rir: rir ?? [2, 3],
    loads,
  }
}
