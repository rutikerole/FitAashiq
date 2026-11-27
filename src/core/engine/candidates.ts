import { EXERCISES } from '../data/exercises.ts'
import { FALL_OR_INVERTED, LYING_EXERCISES } from '../data/positions.ts'
import type { ExerciseDef, JointId, RegionId, SlotRole } from '../types.ts'
import type { EngineContext } from './context.ts'

const byId = new Map(EXERCISES.map((e, i) => [e.id, { e, i }]))

export function exercise(id: string): ExerciseDef {
  const hit = byId.get(id)
  if (!hit) throw new Error(`Unknown exercise ${id}`)
  return hit.e
}

export function hasExercise(id: string): boolean {
  return byId.has(id)
}

export function primaryRegion(e: ExerciseDef): RegionId {
  for (const [r, w] of Object.entries(e.targets)) if (w === 1) return r as RegionId
  throw new Error(`Exercise ${e.id} has no primary region`)
}

/** Why an exercise is not allowed for this person (null = allowed). */
export function exclusionReason(
  e: ExerciseDef,
  ctx: EngineContext,
): 'equipment' | 'injury' | 'level' | 'pregnancy' | null {
  if (!e.equipment.every((k) => ctx.equipment.has(k))) return 'equipment'
  for (const j of ctx.injuries) if (e.stress[j] === 2) return 'injury'
  if (
    ctx.modes.pregnancy &&
    (LYING_EXERCISES.has(e.id) ||
      FALL_OR_INVERTED.has(e.id) ||
      e.pattern === 'core_flexion' ||
      e.stress.lower_back === 2)
  )
    return 'pregnancy'
  if (e.level > ctx.maxLevel) return 'level'
  return null
}

/** Joints this person reported that the exercise loads notably (shown as a caution chip). */
export function cautionJoints(e: ExerciseDef, injuries: ReadonlySet<JointId>): JointId[] {
  return [...injuries].filter((j) => e.stress[j] === 1)
}

/**
 * Valid alternatives for a slot, best first. Main slots only accept compound lifts when any
 * exist, so the slot's guaranteed secondary coverage (e.g. presses → front delt) holds for
 * every alternative the user might pick.
 */
export function candidates(region: RegionId, role: SlotRole, ctx: EngineContext): ExerciseDef[] {
  const pool = EXERCISES.filter((e) => e.targets[region] === 1 && exclusionReason(e, ctx) === null)
  const compound = pool.filter((e) => e.mechanic === 'compound' && e.load !== 'time')
  const usable = role === 'main' && compound.length > 0 ? compound : pool
  return [...usable].sort(
    (a, b) => score(b, role, ctx) - score(a, role, ctx) || order(a) - order(b),
  )
}

function order(e: ExerciseDef): number {
  return byId.get(e.id)?.i ?? 0
}

/** Ranking for the default pick. Deterministic; ties fall back to the curated library order. */
export function score(e: ExerciseDef, role: SlotRole, ctx: EngineContext): number {
  const { experience, goal, modes, base } = ctx
  let s = 0
  if (role !== 'accessory' && e.mechanic === 'compound') s += 3
  if (role === 'accessory' && e.mechanic === 'isolation') s += 1
  if (e.load === 'time' && role !== 'accessory') s -= 2

  // Stability first for beginners and seniors; free weights for experienced lifters.
  if (experience === 'beginner' || modes.senior) s += e.level === 1 ? 2 : 0
  else if (role === 'main' && e.level === 2) s += 1
  if (modes.senior && e.equipment.includes('machine')) s += 1

  if (base === 'gym') {
    if (e.load === 'weight') s += 1 // loadable lifts progress in small, measurable steps
    if (goal === 'strength' && role === 'main' && e.equipment.includes('barbell')) s += 2
    if (e.equipment.includes('band')) s -= 3 // a gym has better options than bands
    if (e.load === 'reps' && e.equipment.length === 0 && role !== 'accessory') s -= 1
  } else if (base === 'home') {
    if (e.load === 'weight') s += 1 // loadable beats bodyweight when dumbbells exist
  }

  // Strength goal: main lifts that live in low rep ranges (deadlift, back squat) come first.
  if (goal === 'strength' && role === 'main' && e.repRange[0] <= 5) s += 1
  // High-skill bodyweight moves are something you progress into, not a default.
  if (e.load === 'reps' && e.level === 3 && experience !== 'advanced') s -= 2
  // Seniors: no loaded spinal flexion by default (bone density unknown).
  if (modes.senior && e.pattern === 'core_flexion') s -= 2

  // Experienced lifters shouldn't default to the easiest rung of a bodyweight ladder.
  if (experience !== 'beginner' && e.load === 'reps' && e.harder !== undefined && e.level === 1)
    s -= 2
  if (e.unilateral && role === 'main') s -= 1

  s -= 3 * cautionJoints(e, ctx.injuries).length
  return s
}

/**
 * The smallest stimulus each region gets from ANY valid alternative of a slot. Coverage built
 * on these numbers cannot be broken by swapping (ADR-005).
 */
export function guaranteed(options: readonly ExerciseDef[]): Partial<Record<RegionId, number>> {
  const [first, ...rest] = options
  if (!first) return {}
  const out: Partial<Record<RegionId, number>> = {}
  for (const [key, w] of Object.entries(first.targets) as [RegionId, number][]) {
    const min = rest.reduce((m, e) => Math.min(m, e.targets[key] ?? 0), w)
    if (min > 0) out[key] = min
  }
  return out
}
