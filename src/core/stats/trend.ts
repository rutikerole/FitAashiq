export interface Point {
  x: number
  y: number
}

/** Trailing moving average over the previous `days` days of points (x in epoch ms). */
export function movingAverage(points: readonly Point[], days: number): Point[] {
  const span = days * 86_400_000
  return points.map((p) => {
    const window = points.filter((q) => q.x <= p.x && q.x > p.x - span)
    return { x: p.x, y: window.reduce((s, q) => s + q.y, 0) / window.length }
  })
}

const DAY_MS = 86_400_000

/**
 * "vs last week" for body weight: the latest entry against the newest one 6–13 days before it.
 * An older entry isn't last week. The change is measured as shown (0.1 in the user's unit), so
 * it never reads "−0".
 */
export function weekChange(
  entries: readonly { at: number; kg: number }[],
  show: (kg: number) => number,
): number | null {
  const latest = entries[entries.length - 1]
  if (!latest) return null
  const ref = entries
    .filter((e) => e.at <= latest.at - 6 * DAY_MS && e.at >= latest.at - 13 * DAY_MS)
    .pop()
  if (!ref) return null
  return Math.round((show(latest.kg) - show(ref.kg)) * 10) / 10
}
