import type { LoadType } from '../types.ts'

export type PRKind = 'weight' | 'e1rm' | 'reps_at_weight' | 'reps' | 'time'

export interface PR {
  kind: PRKind
  value: number
  previous: number
}

export interface SetValues {
  kg: number | null
  reps: number | null
  sec: number | null
}

/** Epley estimated 1RM; only trusted up to 10 reps (RESEARCH §A.4). */
export function e1rm(kg: number, reps: number): number | null {
  if (kg <= 0 || reps < 1 || reps > 10) return null
  return reps === 1 ? kg : kg * (1 + reps / 30)
}

const EPS = 1e-6
/**
 * Weights closer than this are the same weight: it is under the 0.1 lb display rounding
 * (0.023 kg) and far under any real plate step (0.25 kg, 0.5 lb), so a load re-typed in the
 * other unit is never a "new record".
 */
const WEIGHT_EPS = 0.03

/**
 * Best new record this set sets against every earlier working set of the same exercise.
 * The first ever log of an exercise is a baseline, never a "PR" (no fake celebrations).
 */
/**
 * `noEstimate`: under-18s never see estimated 1RMs (ADR-010). Their PRs are heavier weight or more
 * reps at a weight.
 */
export function detectPR(
  set: SetValues,
  load: LoadType,
  prior: readonly SetValues[],
  { noEstimate = false }: { noEstimate?: boolean } = {},
): PR | null {
  if (prior.length === 0) return null
  const kg = set.kg ?? 0
  const reps = set.reps ?? 0

  if (load === 'time') {
    const sec = set.sec ?? 0
    const best = Math.max(
      0,
      ...prior.filter((p) => (p.kg ?? 0) >= kg - WEIGHT_EPS).map((p) => p.sec ?? 0),
    )
    return sec > best + EPS ? { kind: 'time', value: sec, previous: best } : null
  }

  if (load === 'weight') {
    if (kg <= 0 || reps < 1) return null
    const bestKg = Math.max(0, ...prior.filter((p) => (p.reps ?? 0) >= 1).map((p) => p.kg ?? 0))
    if (kg > bestKg + WEIGHT_EPS) return { kind: 'weight', value: kg, previous: bestKg }
    const mine = e1rm(kg, reps)
    const best1rm = Math.max(0, ...prior.map((p) => e1rm(p.kg ?? 0, p.reps ?? 0) ?? 0))
    if (!noEstimate && mine !== null && best1rm > 0 && mine > best1rm + 2 * WEIGHT_EPS)
      return { kind: 'e1rm', value: round1(mine), previous: round1(best1rm) }
  }

  // Reps: more reps than ever at this load or heavier.
  const comparable = prior.filter((p) => (p.kg ?? 0) >= kg - WEIGHT_EPS)
  if (comparable.length === 0) return null
  const bestReps = Math.max(...comparable.map((p) => p.reps ?? 0))
  if (reps > bestReps)
    return { kind: load === 'weight' ? 'reps_at_weight' : 'reps', value: reps, previous: bestReps }
  return null
}

const round1 = (n: number) => Math.round(n * 10) / 10
