// Plate maths for barbell lifts: what goes on each side, and warm-up ramps (RESEARCH §A.12).
import type { ExerciseType } from './types.ts'
import { fromDisplayWeight, toDisplayWeight, type Units } from './units.ts'

const PLATES: Record<Units, readonly number[]> = {
  metric: [25, 20, 15, 10, 5, 2.5, 1.25],
  imperial: [45, 35, 25, 10, 5, 2.5],
}
export const BAR: Record<Units, number> = { metric: 20, imperial: 45 }

/** Plates per side (in display units) for a total bar weight, or null if it can't be loaded. */
export function platesPerSide(totalKg: number, units: Units): number[] | null {
  const total = toDisplayWeight(totalKg, units)
  let side = (total - BAR[units]) / 2
  if (side < -1e-9) return null
  const out: number[] = []
  for (const p of PLATES[units]) {
    while (side >= p - 1e-9) {
      out.push(p)
      side -= p
    }
  }
  return side > 0.01 ? null : out
}

export interface WarmupSet {
  kg: number
  reps: number
}

/** Ramp-up sets before the first working set of a lift. Barbell ramps never go below the bar. */
export function warmups(
  workKg: number,
  type: ExerciseType,
  units: Units,
  barbell: boolean,
  stepKg: number,
): WarmupSet[] {
  const ramp: [number, number][] =
    type === 'heavy'
      ? [
          [0.5, 8],
          [0.7, 4],
          [0.85, 2],
        ]
      : type === 'compound'
        ? [
            [0.5, 8],
            [0.75, 3],
          ]
        : []
  const step = toDisplayWeight(stepKg, units) || 1
  const floor = barbell ? fromDisplayWeight(BAR[units], units) : 0
  const out: WarmupSet[] = []
  for (const [pct, reps] of ramp) {
    const shown = Math.round((toDisplayWeight(workKg, units) * pct) / step) * step
    const kg = Math.max(floor, fromDisplayWeight(shown, units))
    if (kg >= workKg - 1e-9) continue
    if (out.some((w) => Math.abs(w.kg - kg) < 1e-6)) continue
    out.push({ kg, reps })
  }
  return out
}
