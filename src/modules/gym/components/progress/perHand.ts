// Which weights are one dumbbell of a pair (v2 P3, ADR-030). The exercise library has no field for
// it, so it is derived from the equipment, conservatively. A dumbbell lift's logged weight is the
// weight of one dumbbell: the app's starting weight for any dumbbell lift is a single 5 kg
// dumbbell (Workout's starterKg), and progression moves to "the next pair" (RESEARCH.md, ADR-007).
// So a press with two 30 kg dumbbells is logged as 30 kg, and saying "30 kg" alone on a records
// wall beside a 100 kg barbell lift undersells it; "30 kg/hand" says what was held.
import type { ExerciseDef } from '../../../../core/types.ts'

/**
 * Bilateral dumbbell lifts that hold ONE dumbbell (with both hands, on the hips, between the
 * feet): their weight is the whole load, so they are never "per hand". A test checks that every
 * bilateral dumbbell lift whose cues say "one dumbbell" or "a dumbbell" is listed here.
 */
const ONE_DUMBBELL: ReadonlySet<string> = new Set([
  'db-pullover',
  'overhead-db-extension',
  'goblet-squat',
  'db-lying-leg-curl',
  'db-hip-thrust',
])

/**
 * A weighted lift done with a dumbbell in each hand, so its logged weight is per hand:
 * - loaded only by dumbbells (a bench may support you; anything else, such as a kettlebell
 *   option, makes it unclear what was held);
 * - not one-sided (a one-arm row holds one dumbbell: its weight is simply what was lifted);
 * - not one of the known single-dumbbell lifts.
 * When unsure it says no, and the weight shows as plain kg, as before.
 */
export function perHand(e: Pick<ExerciseDef, 'id' | 'equipment' | 'load' | 'unilateral'>): boolean {
  return (
    e.load === 'weight' &&
    !e.unilateral &&
    e.equipment.includes('dumbbell') &&
    e.equipment.every((q) => q === 'dumbbell' || q === 'bench') &&
    !ONE_DUMBBELL.has(e.id)
  )
}
