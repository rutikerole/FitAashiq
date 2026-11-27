import type { ExerciseDef, Plan, RegionId } from '../types.ts'
import { candidates, exercise, guaranteed } from './candidates.ts'
import type { EngineContext } from './context.ts'

export type Coverage = Partial<Record<RegionId, number>>

export function addInto(into: Coverage, targets: ExerciseDef['targets'] | Coverage, sets: number) {
  for (const [r, w] of Object.entries(targets) as [RegionId, number][]) {
    into[r] = (into[r] ?? 0) + w * sets
  }
}

/** Weekly fractional sets per region from the exercises actually chosen. */
export function actualCoverage(plan: Plan): Coverage {
  const out: Coverage = {}
  for (const day of plan.days)
    for (const slot of day.slots) addInto(out, exercise(slot.exerciseId).targets, slot.sets)
  return round(out)
}

/**
 * Weekly fractional sets per region that hold no matter which valid alternative the user picks
 * for each slot. This is the number the engine plans against (ADR-005).
 */
export function guaranteedCoverage(plan: Plan, ctx: EngineContext): Coverage {
  const out: Coverage = {}
  const cache = new Map<string, Coverage>()
  for (const day of plan.days)
    for (const slot of day.slots) {
      const key = `${slot.region}|${slot.role}`
      let g = cache.get(key)
      if (!g) {
        g = guaranteed(candidates(slot.region, slot.role, ctx))
        cache.set(key, g)
      }
      addInto(out, g, slot.sets)
    }
  return round(out)
}

function round(c: Coverage): Coverage {
  const out: Coverage = {}
  for (const [r, v] of Object.entries(c) as [RegionId, number][]) out[r] = Math.round(v * 100) / 100
  return out
}
