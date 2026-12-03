// "Purana Tu vs Naya Tu" (ADR-028): each set races the same set from the last time this exercise
// was trained. Pure and deterministic, like the PR rules it sits next to: every verdict can be
// traced to two sets the person can see on the screen.
import { withHand, type Said } from '../perHand.ts'
import type { LoadType } from '../types.ts'
import { formatWeight, type Units } from '../units.ts'
import { e1rm } from './pr.ts'

export interface GhostSet {
  kg: number | null
  reps: number | null
  sec: number | null
}

/** The last finished, non-deload session of an exercise: what the engine's target came from. */
export interface Ghost {
  at: number
  /** Working sets in the order they were done. */
  sets: readonly GhostSet[]
}

/** How a set compares with its ghost. A tie stays neutral; "under" is never shamed. */
export type Outcome = 'beat' | 'tie' | 'under'

/**
 * Weights closer than this are the same weight (as in pr.ts): below the 0.1 lb display rounding,
 * so a load re-typed in the other unit is never a race won or lost.
 */
export const WEIGHT_EPS = 0.03

/** The ghost of set `index` (0-based): the same set last time, or null past last time's sets. */
export function ghostSet(ghost: Ghost | null | undefined, index: number): GhostSet | null {
  if (!ghost || index < 0) return null
  return ghost.sets[index] ?? null
}

const amount = (s: GhostSet, load: LoadType) => (load === 'time' ? (s.sec ?? 0) : (s.reps ?? 0))

/** Estimated 1RM, for weighted sets only, and never for under-18s (ADR-010). */
function estimate(s: GhostSet, load: LoadType, noEstimate: boolean): number | null {
  if (load !== 'weight' || noEstimate) return null
  return e1rm(s.kg ?? 0, s.reps ?? 0)
}

/**
 * Beat: more reps (or seconds) at the same or a heavier weight, more weight for the same reps, or
 * (weighted sets, adults) a higher estimated 1RM. Tie: the same weight and the same reps.
 * Anything else is "under": a different day, never a failure.
 */
export function compareSet(
  set: GhostSet,
  ghost: GhostSet,
  load: LoadType,
  { noEstimate = false }: { noEstimate?: boolean } = {},
): Outcome {
  const kg = set.kg ?? 0
  const was = ghost.kg ?? 0
  const v = amount(set, load)
  const gv = amount(ghost, load)
  if (Math.abs(kg - was) <= WEIGHT_EPS) return v > gv ? 'beat' : v === gv ? 'tie' : 'under'
  if (kg > was && v >= gv) return 'beat'
  const mine = estimate(set, load, noEstimate)
  const theirs = estimate(ghost, load, noEstimate)
  if (mine !== null && theirs !== null && mine > theirs + 2 * WEIGHT_EPS) return 'beat'
  return 'under'
}

/** What the logger says about the values about to be logged, before "Set done". */
export type Hint =
  /** Ahead of the ghost: by weight and/or reps, or by estimated 1RM alone. */
  | { kind: 'ahead'; kg: number; value: number; e1rm: number | null }
  /** This many more reps (or seconds) at this weight would beat the ghost. */
  | { kind: 'close'; more: number }
  /** Behind or far off: just show the ghost, no judgement. */
  | { kind: 'ghost' }

/** The furthest a "N aur = purane tu se aage" nudge reaches: a little more, never a grind. */
export const NUDGE_MAX = { reps: 2, sec: 5 } as const

export function liveHint(
  set: GhostSet,
  ghost: GhostSet,
  load: LoadType,
  { noEstimate = false, gentle = false }: { noEstimate?: boolean; gentle?: boolean } = {},
): Hint {
  const opts = { noEstimate }
  if (compareSet(set, ghost, load, opts) === 'beat') {
    const kg = (set.kg ?? 0) - (ghost.kg ?? 0)
    const value = amount(set, load) - amount(ghost, load)
    // Heavier for fewer reps (or lighter for more) wins only on the estimate: say that, honestly.
    const byEstimate = (kg < -WEIGHT_EPS && value > 0) || (kg > WEIGHT_EPS && value < 0)
    const mine = estimate(set, load, noEstimate)
    const theirs = estimate(ghost, load, noEstimate)
    return {
      kind: 'ahead',
      kg: Math.abs(kg) <= WEIGHT_EPS ? 0 : kg,
      value,
      e1rm: byEstimate && mine !== null && theirs !== null ? mine - theirs : null,
    }
  }
  // People whose plan says go gently (pregnancy, a light start, an injury, under 18, 50+) are
  // never nudged for more: they see the ghost and nothing else.
  if (gentle) return { kind: 'ghost' }
  const max = load === 'time' ? NUDGE_MAX.sec : NUDGE_MAX.reps
  const base = amount(set, load)
  for (let more = 1; more <= max; more++) {
    const next =
      load === 'time' ? { ...set, sec: base + more } : { ...set, reps: base + more, sec: null }
    if (compareSet(next, ghost, load, opts) === 'beat') return { kind: 'close', more }
  }
  return { kind: 'ghost' }
}

const unitWord = (n: number, load: LoadType) => (load === 'time' ? 'sec' : n === 1 ? 'rep' : 'reps')

/**
 * "+2.5 kg, +1 rep", or "est. 1RM +0.9 kg" when only the estimate is ahead (named first, so the
 * number is never read as the change in weight). For a dumbbell pair (`hand`) the weight is per
 * hand, as on the PR overlay: shown "+2.5 kg/haath", read "+2.5 kg per hand" (pass 86).
 */
export function gainText(
  h: Extract<Hint, { kind: 'ahead' }>,
  load: LoadType,
  units: Units,
  hand = false,
): Said {
  const kg = (n: number) => withHand(`+${formatWeight(n, units)}`, hand)
  if (h.e1rm !== null) {
    const gain = kg(h.e1rm)
    return { shown: `est. 1RM ${gain.shown}`, spoken: `est. 1RM ${gain.spoken}` }
  }
  const parts: Said[] = []
  if (h.kg > 0) parts.push(kg(h.kg))
  if (h.value > 0) {
    const more = `+${String(h.value)} ${unitWord(h.value, load)}`
    parts.push({ shown: more, spoken: more })
  }
  return {
    shown: parts.map((p) => p.shown).join(', '),
    spoken: parts.map((p) => p.spoken).join(', '),
  }
}

/**
 * The logger's live line against the ghost, as a bold part and a quiet part ("+1 rep" / "vs last
 * time", "1 rep aur" / "= purane tu se aage"); null when it only shows the ghost.
 */
export function hintParts(
  h: Hint,
  load: LoadType,
  units: Units,
  hand = false,
): { main: Said; sub: string } | null {
  if (h.kind === 'ahead') return { main: gainText(h, load, units, hand), sub: 'vs last time' }
  if (h.kind === 'close') {
    const more = `${String(h.more)} ${unitWord(h.more, load)} aur`
    return { main: { shown: more, spoken: more }, sub: '= purane tu se aage' }
  }
  return null
}

/** The same line as one sentence, as shown. */
export function hintText(h: Hint, load: LoadType, units: Units, hand = false): string | null {
  const parts = hintParts(h, load, units, hand)
  return parts ? `${parts.main.shown} ${parts.sub}` : null
}
