// The PR overlay's text, as a pure function so its per-hand mark is testable (pass 84).
import { perHand, withHand, type Said } from '../../../../core/perHand.ts'
import type { PR } from '../../../../core/stats/pr.ts'
import type { ExerciseDef } from '../../../../core/types.ts'
import { formatWeight, type Units } from '../../../../core/units.ts'

const plain = (text: string): Said => ({ shown: text, spoken: text })

/**
 * The PR overlay's number and gain: a dumbbell pair's weight is per haath (pass 84), shown as
 * "kg/haath" and read "kg per hand" (pass 86).
 */
export function prText(pr: PR, e: ExerciseDef, units: Units): { value: Said; delta: Said } {
  const kg = (n: number) => withHand(formatWeight(n, units), perHand(e))
  const value =
    pr.kind === 'time'
      ? plain(`${String(pr.value)} s`)
      : pr.kind === 'reps' || pr.kind === 'reps_at_weight'
        ? plain(`${String(pr.value)} reps`)
        : kg(pr.value)
  if (pr.kind === 'weight' || pr.kind === 'e1rm') {
    const gain = kg(pr.value - pr.previous)
    const tail = pr.kind === 'e1rm' ? ' est. 1RM' : ''
    return { value, delta: { shown: `+${gain.shown}${tail}`, spoken: `+${gain.spoken}${tail}` } }
  }
  return {
    value,
    delta: plain(`+${String(pr.value - pr.previous)} ${pr.kind === 'time' ? 's' : 'reps'}`),
  }
}
