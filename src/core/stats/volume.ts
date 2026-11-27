import { exercise, hasExercise } from '../engine/candidates.ts'
import type { Coverage } from '../engine/coverage.ts'
import type { RegionId } from '../types.ts'

export interface LoggedSet {
  exerciseId: string
  kind: 'warmup' | 'work'
}

/** Fractional hard sets per region from logged working sets (same counting as the engine). */
export function regionSets(sets: readonly LoggedSet[]): Coverage {
  const out: Coverage = {}
  for (const s of sets) {
    if (s.kind !== 'work' || !hasExercise(s.exerciseId)) continue
    for (const [r, w] of Object.entries(exercise(s.exerciseId).targets) as [RegionId, number][])
      out[r] = (out[r] ?? 0) + w
  }
  return out
}

/** Load ÷ target per region, for the muscle-map heat. Regions without a target use 4 sets. */
export function heat(load: Coverage, targets: Partial<Record<RegionId, number>>): Coverage {
  const out: Coverage = {}
  for (const [r, v] of Object.entries(load) as [RegionId, number][]) {
    const t = targets[r] ?? 0
    out[r] = v / (t > 0 ? t : 4)
  }
  return out
}
