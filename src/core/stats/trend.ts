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
