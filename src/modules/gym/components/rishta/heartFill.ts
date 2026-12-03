// The Rishta heart's fill (ADR-027, critique #10): progress shown as area, never empty.

/**
 * Where the waterline sits (y, in the 100 × 92 box) when 0, 10 %, … 100 % of the heart's area is
 * filled from the tip: measured from HEART (isPointInFill on a 0.25-unit grid). Filling by area,
 * not height, keeps a low level honest: the tip is narrow, so 18 % by height looked empty.
 */
const LINE = [92, 68.3, 59.3, 51.8, 45, 38.8, 32.8, 26.8, 20.8, 14.3, 4] as const
/** The wave's mean surface sits this far below the top of its box. */
export const SURFACE = 5
/** The least the heart ever shows: a real pool, so it never reads as empty (critique #10). */
export const MIN_FILL = 0.18

/** Progress 0..1 → the share of the heart's area that is liquid. */
export function shownFill(progress: number): number {
  const p = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0))
  return MIN_FILL + (1 - MIN_FILL) * p
}

/** The waterline's y for a share of the area (interpolated from LINE). */
export function waterline(area: number): number {
  const a = Math.min(1, Math.max(0, area)) * 10
  const i = Math.min(9, Math.floor(a))
  const lo = LINE[i] ?? 92
  const hi = LINE[i + 1] ?? 4
  return lo + (hi - lo) * (a - i)
}
