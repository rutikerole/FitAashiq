// The duel card's input (ADR-035), built where the entry button lives: the exercise library and
// duelText are already in the screens that offer the card, so the lazy card chunk never imports
// them (importing them there split shared chunks of the first download).
import { exercise } from '../../core/engine/candidates.ts'
import { perHand } from '../../core/perHand.ts'
import { duelText, type Duel } from '../../core/stats/duel.ts'
import type { Units } from '../../core/units.ts'
import type { DuelCardInput } from './duelCard.ts'

/** The lift's name and muscles, and duelText's words. Nothing about the person. */
export function duelCardInput(exerciseId: string, duel: Duel, units: Units): DuelCardInput {
  const e = exercise(exerciseId)
  return { exercise: e.name, text: duelText(duel, units, perHand(e)), heat: { ...e.targets } }
}
