// The PR overlay's text, as a pure function so its per-hand mark is testable (pass 84).
import { perHand, withHand } from '../../../../core/perHand.ts'
import type { PR } from '../../../../core/stats/pr.ts'
import type { ExerciseDef } from '../../../../core/types.ts'
import { formatWeight, type Units } from '../../../../core/units.ts'

/** The PR overlay's number and gain: a dumbbell pair's weight is per haath (pass 84). */
export function prText(pr: PR, e: ExerciseDef, units: Units): { value: string; delta: string } {
  const kg = (n: number) => withHand(formatWeight(n, units), perHand(e)).shown
  const value =
    pr.kind === 'time'
      ? `${String(pr.value)} s`
      : pr.kind === 'reps' || pr.kind === 'reps_at_weight'
        ? `${String(pr.value)} reps`
        : kg(pr.value)
  const delta =
    pr.kind === 'weight' || pr.kind === 'e1rm'
      ? `+${kg(pr.value - pr.previous)}${pr.kind === 'e1rm' ? ' est. 1RM' : ''}`
      : `+${String(pr.value - pr.previous)} ${pr.kind === 'time' ? 's' : 'reps'}`
  return { value, delta }
}
