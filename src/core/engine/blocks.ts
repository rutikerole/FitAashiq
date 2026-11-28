// Volume progression between training blocks (ADR-026). Pure: same profile in, same answer out.
import type { Plan, Profile } from '../types.ts'
import { contextFrom } from './context.ts'
import { guaranteedCoverage } from './coverage.ts'
import { generatePlan } from './generate.ts'
import { maxVolumeStep } from './volume.ts'

/** Working sets a plan asks for in one week. */
export function weeklySets(plan: Pick<Plan, 'days'>): number {
  return plan.days.reduce((n, d) => n + d.slots.reduce((m, s) => m + s.sets, 0), 0)
}

/** Coverage may drop by rounding noise only. */
const COVERAGE_TOLERANCE = 0.01

/**
 * Whether `next` really trains more than `base`. It must ask for more weekly sets, give no
 * region less guaranteed coverage, and raise no time warning that `base` did not have. Sessions
 * are time-capped, so a higher target often changes nothing, or only shuffles sets between
 * muscles. That is not progress, and the app must not claim it is.
 */
export function trainsMore(base: Plan, next: Plan, profile: Profile): boolean {
  if (weeklySets(next) <= weeklySets(base)) return false
  const ctx = contextFrom(profile)
  const before = guaranteedCoverage(base, ctx)
  const after = guaranteedCoverage(next, ctx)
  for (const [r, v] of Object.entries(before))
    if ((after[r as keyof typeof after] ?? 0) < v - COVERAGE_TOLERANCE) return false
  const tight = (p: Plan) => p.warnings.some((w) => w.id === 'time_tight')
  return !tight(next) || tight(base)
}

export interface VolumeStepUp {
  step: number
  /** Weekly working sets the new plan adds over the current step's plan. */
  addedSets: number
}

/**
 * The smallest step above `step` whose plan really trains more, or null if no step up to the
 * table max does (the sessions are already full). One raise per block, whatever its size.
 */
export function nextVolumeStep(profile: Profile, step: number): VolumeStepUp | null {
  const max = maxVolumeStep(contextFrom(profile))
  const base = generatePlan(profile, { id: 'base', now: 0, volumeStep: step })
  for (let k = step + 1; k <= max; k++) {
    const next = generatePlan(profile, { id: 'next', now: 0, volumeStep: k })
    if (trainsMore(base, next, profile))
      return { step: k, addedSets: weeklySets(next) - weeklySets(base) }
  }
  return null
}
