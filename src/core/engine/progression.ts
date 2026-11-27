import { LOWER_BODY_GROUPS } from '../data/regions.ts'
import type { Effort, ExerciseDef, Experience, Prescription, Target } from '../types.ts'
import { fromDisplayWeight, toDisplayWeight, type Units } from '../units.ts'
import { exercise as exerciseById, hasExercise, primaryRegion } from './candidates.ts'
import { groupOf } from './volume.ts'

/** One past session of an exercise: its working sets and the plain-word effort, if given. */
/** Bodyweight reps stop climbing here; beyond it, slower tempo or a harder variation. */
export const REP_CAP = 40

export interface ExerciseSession {
  at: number
  sets: readonly { kg: number | null; reps: number | null; sec: number | null }[]
  effort: Effort | null
}

export interface ProgressionInput {
  exercise: ExerciseDef
  prescription: Prescription
  experience: Experience
  units: Units
  /** Most recent first. Working sets only. */
  history: readonly ExerciseSession[]
  deload: boolean
  /** Whether a harder variation can be used today (kit, safety, not already in the session). */
  canUse?: (exerciseId: string) => boolean
}

/** Smallest sensible load jump for this exercise, in kg (RESEARCH §A.13.6, ADR-007). */
export function loadStep(e: ExerciseDef, units: Units): number {
  const lower = LOWER_BODY_GROUPS.has(groupOf(primaryRegion(e)))
  const big = e.mechanic === 'compound' && lower
  const has = (k: ExerciseDef['equipment'][number]) => e.equipment.includes(k)
  if (units === 'imperial') {
    const lb = has('kettlebell') ? 9 : has('dumbbell') ? 5 : big ? 10 : 5
    return fromDisplayWeight(lb, 'imperial')
  }
  if (has('kettlebell')) return 4
  if (has('dumbbell')) return 2.5
  return big ? 5 : 2.5
}

/** Round a load to what the user can actually put on the bar, in their own units. */
export function roundLoad(
  kg: number,
  stepKg: number,
  units: Units,
  mode: 'up' | 'down' | 'nearest',
): number {
  const step = toDisplayWeight(stepKg, units) || 1
  const shown = toDisplayWeight(kg, units)
  const n = shown / step
  const k =
    mode === 'up' ? Math.ceil(n - 1e-9) : mode === 'down' ? Math.floor(n + 1e-9) : Math.round(n)
  return fromDisplayWeight(Math.max(0, k * step), units)
}

const minOf = (xs: readonly (number | null)[]) => Math.min(...xs.map((x) => x ?? 0))
const maxOf = (xs: readonly (number | null)[]) => Math.max(0, ...xs.map((x) => x ?? 0))

/** Next session's target for one exercise, with the rule that produced it ("Kyun?"). */
/** Targets never exceed what the logger and the backup schema accept (one typo can't break backups). */
export const LIMITS = { kg: 1000, reps: 200, sec: 3600 }

export function nextTarget(input: ProgressionInput): Target {
  const t = rawTarget(input)
  const max = input.exercise.load === 'time' ? LIMITS.sec : LIMITS.reps
  return {
    ...t,
    kg: t.kg === null ? null : Math.min(t.kg, LIMITS.kg),
    value: Math.min(Math.max(0, t.value), max),
  }
}

function rawTarget(input: ProgressionInput): Target {
  const {
    exercise: e,
    prescription,
    experience,
    units,
    history,
    deload,
    canUse = () => true,
  } = input
  const [lo, hi] = prescription.range
  const mid = Math.round((lo + hi) / 2)
  const last = history[0]
  const prev = history[1]

  if (!last || last.sets.length === 0) {
    return {
      kg: null,
      value: e.load === 'weight' ? mid : lo,
      rule: 'calibrate',
      params: { reps: hi + 3 },
    }
  }

  const valueOf = (s: ExerciseSession['sets'][number]) => (e.load === 'time' ? s.sec : s.reps)
  const lastKg = maxOf(last.sets.map((s) => s.kg))
  const kgOrNull = lastKg > 0 ? lastKg : null
  const lowest = minOf(last.sets.map(valueOf))
  const atTop = (s: ExerciseSession) =>
    s.effort !== 'fail' && s.sets.every((x) => (valueOf(x) ?? 0) >= hi)
  const missed = (s: ExerciseSession) => s.sets.some((x) => (valueOf(x) ?? 0) < lo)
  const sameLoad = (s: ExerciseSession | undefined) =>
    s !== undefined && maxOf(s.sets.map((x) => x.kg)) === lastKg
  const step = loadStep(e, units)

  if (deload) {
    const kg = kgOrNull === null ? null : roundLoad(lastKg * 0.9, step, units, 'down')
    return { kg, value: lo, rule: 'deload', params: {} }
  }

  // Beginners (or an "easy" day) earn the jump after one session at the top; others after two.
  const hitsNeeded = experience === 'beginner' || last.effort === 'easy' ? 1 : 2
  const earned =
    atTop(last) && (hitsNeeded === 1 || (prev !== undefined && atTop(prev) && sameLoad(prev)))

  if (earned) {
    if (e.load === 'weight') {
      const next = roundLoad(lastKg + step, step, units, 'up')
      // A jump over 10% (light dumbbells) is bridged with extra reps first.
      if ((next - lastKg) / lastKg > 0.1 && lowest < hi + 2) {
        return { kg: lastKg, value: hi + 2, rule: 'rep_ceiling', params: { next } }
      }
      return { kg: next, value: lo, rule: 'add_load', params: { from: lastKg, step } }
    }
    if (e.harder && hasExercise(e.harder) && canUse(e.harder)) {
      const harder = exerciseById(e.harder)
      return {
        kg: null,
        value: harder.repRange[0],
        rule: 'harder_variation',
        switchTo: harder.id,
        params: { name: harder.name },
      }
    }
    if (e.load === 'time')
      return { kg: kgOrNull, value: lowest + 5, rule: 'add_time', params: { add: 5 } }
    if (kgOrNull !== null) {
      return {
        kg: roundLoad(lastKg + 2.5, 2.5, units, 'up'),
        value: lo,
        rule: 'add_load',
        params: { from: lastKg, step: 2.5 },
      }
    }
    // No harder rung available: keep climbing reps from where the user actually is.
    if (lowest >= REP_CAP) {
      // Maxed out: never a lower target; progress now comes from tempo or a harder swap.
      return { kg: null, value: lowest, rule: 'rep_ceiling', params: { cap: REP_CAP } }
    }
    return {
      kg: null,
      value: Math.min(Math.max(lowest + 1, hi + 3), REP_CAP),
      rule: 'rep_ceiling',
      params: {},
    }
  }

  // Every set at the top but rated "fail": the reps were there, the quality wasn't. Hold.
  if (last.effort === 'fail' && last.sets.every((x) => (valueOf(x) ?? 0) >= hi)) {
    return { kg: kgOrNull, value: lowest, rule: 'hold', params: { why: 'fail' } }
  }

  if (atTop(last)) {
    return { kg: kgOrNull, value: hi, rule: 'hold', params: { why: 'confirm' } }
  }

  if (missed(last)) {
    if (e.load === 'weight' && prev !== undefined && missed(prev) && sameLoad(prev)) {
      return {
        kg: roundLoad(lastKg * 0.9, step, units, 'down'),
        value: lo,
        rule: 'reduce_load',
        params: { from: lastKg },
      }
    }
    return { kg: kgOrNull, value: lo, rule: 'hold', params: { why: 'missed' } }
  }

  if (e.load === 'time')
    return { kg: kgOrNull, value: Math.min(hi, lowest + 5), rule: 'add_time', params: { add: 5 } }
  return { kg: kgOrNull, value: Math.min(hi, lowest + 1), rule: 'add_rep', params: {} }
}
