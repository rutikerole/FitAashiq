// How plates look on the barbell drawing (ADR-028): IWF colours, and thickness and diameter
// that grow with the weight, so the bar reads at a glance the way a loaded bar does in a gym.
// Pure geometry; the plates themselves come from plates.ts.
import type { Units } from './units.ts'

/** IWF colours: 25 red, 20 blue, 15 yellow, 10 green, 5 white; change plates are small. */
export type PlateColor = 'red' | 'blue' | 'yellow' | 'green' | 'white' | 'silver'

export interface PlateLook {
  /** In the person's units, as plates.ts gives it. */
  weight: number
  color: PlateColor
  /** Diameter as a share of a full-size plate (0..1). */
  d: number
  /** Thickness in drawing units before any squeeze to fit the sleeve. */
  t: number
}

const METRIC: Record<number, Omit<PlateLook, 'weight'>> = {
  25: { color: 'red', d: 1, t: 16 },
  20: { color: 'blue', d: 0.94, t: 14 },
  15: { color: 'yellow', d: 0.86, t: 12 },
  10: { color: 'green', d: 0.78, t: 10 },
  5: { color: 'white', d: 0.56, t: 8 },
  2.5: { color: 'red', d: 0.44, t: 6 },
  1.25: { color: 'silver', d: 0.36, t: 5 },
}

/**
 * Imperial plates take the colour and size of the metric plate nearest in weight: 45 lb (20.4 kg)
 * is a blue 20, 35 (15.9) a yellow 15, 25 (11.3) a green 10, 10 (4.5) a white 5, 5 (2.3) a small
 * red 2.5 and 2.5 (1.1) a silver 1.25. That is also how US bumper sets are coloured.
 */
const IMPERIAL: Record<number, number> = { 45: 20, 35: 15, 25: 10, 10: 5, 5: 2.5, 2.5: 1.25 }

export function plateLook(weight: number, units: Units): PlateLook {
  const key = units === 'metric' ? weight : IMPERIAL[weight]
  const look = key === undefined ? undefined : METRIC[key]
  if (!look) throw new Error(`No plate of ${String(weight)} ${units === 'metric' ? 'kg' : 'lb'}`)
  return { weight, ...look }
}

export interface PlacedPlate extends PlateLook {
  /** Distance of the plate's inner face from the collar, in drawing units. */
  x: number
  /** Drawn thickness (squeezed to fit the sleeve when there are many plates). */
  w: number
  /** Drawn height. */
  h: number
}

/** The thinnest a plate is ever drawn: still a visible sliver at 1000 kg on the bar. */
export const MIN_PLATE_W = 2

/**
 * Plates per side from the collar outwards (heaviest first, as plates.ts lists them). When they
 * would run past the sleeve they close up and every plate is squeezed by the same factor, so
 * order and relative size still read correctly.
 */
export function layoutPlates(
  plates: readonly number[],
  units: Units,
  { sleeve, height, gap = 1 }: { sleeve: number; height: number; gap?: number },
): PlacedPlate[] {
  const looks = plates.map((p) => plateLook(p, units))
  const thick = looks.reduce((s, l) => s + l.t, 0)
  const crowded = thick + gap * Math.max(0, looks.length - 1) > sleeve
  const g = crowded ? 0 : gap
  const k = crowded ? sleeve / thick : 1
  const out: PlacedPlate[] = []
  let x = 0
  for (const look of looks) {
    const w = Math.max(MIN_PLATE_W, look.t * k)
    out.push({ ...look, x, w, h: look.d * height })
    x += w + g
  }
  return out
}

/** Compact label: [25, 25, 20, 2.5] → "2×25 + 20 + 2.5". */
export function plateLabel(plates: readonly number[]): string {
  const groups: { weight: number; n: number }[] = []
  for (const p of plates) {
    const last = groups[groups.length - 1]
    if (last?.weight === p) last.n += 1
    else groups.push({ weight: p, n: 1 })
  }
  return groups
    .map((g) => (g.n > 1 ? `${String(g.n)}×${String(g.weight)}` : String(g.weight)))
    .join(' + ')
}
