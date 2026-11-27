export type HeatStep = 0 | 1 | 2 | 3 | 4 | 5

/** Maps weekly load ÷ weekly target to one of the six heat-ramp steps (RESEARCH §7c). */
export function heatStep(ratio: number): HeatStep {
  if (!(ratio > 0)) return 0
  if (ratio < 0.25) return 1
  if (ratio < 0.5) return 2
  if (ratio < 0.75) return 3
  if (ratio < 1) return 4
  return 5
}

/** Legend words for each heat step, in order. Colour is never the only signal. */
export const HEAT_WORDS: readonly string[] = [
  'Untouched',
  'Thoda',
  'Aadha',
  'Kaafi',
  'Almost',
  'Pura pyaar',
]
