import { REGIONS } from '../data/regions.ts'
import type { Experience, Goal, MuscleGroup, RegionId } from '../types.ts'
import type { EngineContext } from './context.ts'

/** Weekly fractional hard sets per muscle group: [start, max] (RESEARCH §A.13.1). */
const SETS: Record<Goal, Record<Experience, [number, number]>> = {
  muscle: { beginner: [8, 12], intermediate: [10, 16], advanced: [12, 20] },
  strength: { beginner: [6, 10], intermediate: [8, 12], advanced: [10, 14] },
  fat_loss: { beginner: [8, 10], intermediate: [10, 13], advanced: [10, 15] },
  recomp: { beginner: [8, 12], intermediate: [10, 14], advanced: [12, 16] },
  general: { beginner: [6, 10], intermediate: [6, 10], advanced: [8, 12] },
}

export const SET_FLOOR = 4

/** Weekly sets per muscle group for this person, after safety adjustments. */
export function groupSets(ctx: EngineContext): number {
  const { experience, goal, modes } = ctx
  let [start] = SETS[goal][experience]
  // Seniors and anyone in conservative mode train at beginner volume (RESEARCH §A.13.9).
  if (modes.senior || modes.conservative) start = Math.min(start, SETS[goal].beginner[0])
  // Beginners asking for 5–6 days keep beginner volume; the extra days just make sessions shorter.
  return Math.max(SET_FLOOR, start)
}

/** Weekly fractional-set target per region = group sets × region weight. */
export function regionTargets(ctx: EngineContext): Partial<Record<RegionId, number>> {
  const sets = groupSets(ctx)
  const out: Partial<Record<RegionId, number>> = {}
  for (const r of REGIONS) {
    if (r.weight > 0) out[r.id] = round1(sets * r.weight)
  }
  return out
}

export function groupOf(id: RegionId): MuscleGroup {
  const info = REGIONS.find((r) => r.id === id)
  if (!info) throw new Error(`Unknown region ${id}`)
  return info.group
}

const round1 = (n: number) => Math.round(n * 10) / 10
