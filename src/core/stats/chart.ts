// Chart geometry for the strength curves and the records-wall sparklines (ADR-030). Pure: the
// components only turn these numbers into SVG.

export interface Pt {
  x: number
  y: number
}

export interface Box {
  width: number
  height: number
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * "Nice" y ticks (1, 2, 2.5 or 5 × 10ⁿ apart; whole numbers only for `integer`) covering [lo, hi],
 * about `count` of them. The first and last tick enclose the data, so the axis never cuts a
 * point off.
 */
export function niceTicks(
  lo: number,
  hi: number,
  count = 4,
  { integer = false }: { integer?: boolean } = {},
): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return []
  if (hi < lo) [lo, hi] = [hi, lo]
  // A flat (or nearly flat) series still gets an axis around its value.
  if (hi - lo < 1e-6) {
    const pad = Math.max(1, Math.abs(hi) * 0.05)
    lo -= pad
    hi += pad
  }
  const raw = (hi - lo) / Math.max(1, count - 1)
  const mag = 10 ** Math.floor(Math.log10(raw))
  // Reps and seconds are whole numbers: their axis never reads "27.5 reps".
  const steps = integer ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]
  const found = (steps.find((m) => m * mag >= raw) ?? 10) * mag
  const step = integer ? Math.max(1, Math.round(found)) : found
  const start = Math.floor(lo / step + 1e-9) * step
  const ticks: number[] = []
  for (let v = start; v < hi + step - 1e-9 && ticks.length < 20; v += step)
    ticks.push(Math.round(v * 1e6) / 1e6)
  return ticks
}

/** Data → box coordinates. A single x (or y) value sits in the middle of the box. */
export function project(
  points: readonly Pt[],
  box: Box,
  [x0, x1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
): Pt[] {
  const w = box.width - box.left - box.right
  const h = box.height - box.top - box.bottom
  return points.map((p) => ({
    x: box.left + (x1 === x0 ? w / 2 : ((p.x - x0) / (x1 - x0)) * w),
    y: box.top + (y1 === y0 ? h / 2 : (1 - (p.y - y0) / (y1 - y0)) * h),
  }))
}

const f = (n: number) => String(Math.round(n * 10) / 10)

/**
 * A smooth curve through every point that never overshoots them (monotone cubic,
 * Fritsch–Carlson): between two sessions the line never shows a peak or dip that wasn't lifted.
 */
export function smoothPath(pts: readonly Pt[]): string {
  const n = pts.length
  if (n === 0) return ''
  const first = pts[0] as Pt
  if (n === 1) return `M${f(first.x)},${f(first.y)}`
  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i] as Pt
    const b = pts[i + 1] as Pt
    dx.push(b.x - a.x)
    slope.push(b.x === a.x ? 0 : (b.y - a.y) / (b.x - a.x))
  }
  const m: number[] = [slope[0] ?? 0]
  for (let i = 1; i < n - 1; i++) {
    const s0 = slope[i - 1] ?? 0
    const s1 = slope[i] ?? 0
    if (s0 * s1 <= 0) m.push(0)
    else {
      const w0 = 2 * (dx[i] ?? 0) + (dx[i - 1] ?? 0)
      const w1 = (dx[i] ?? 0) + 2 * (dx[i - 1] ?? 0)
      m.push((w0 + w1) / (w0 / s0 + w1 / s1))
    }
  }
  m.push(slope[n - 2] ?? 0)
  let d = `M${f(first.x)},${f(first.y)}`
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i] as Pt
    const b = pts[i + 1] as Pt
    const h = (dx[i] ?? 0) / 3
    d += `C${f(a.x + h)},${f(a.y + (m[i] ?? 0) * h)} ${f(b.x - h)},${f(b.y - (m[i + 1] ?? 0) * h)} ${f(b.x)},${f(b.y)}`
  }
  return d
}

/** The curve closed down to `baseY`: the gradient fill under the line. */
export function areaPath(pts: readonly Pt[], baseY: number): string {
  const first = pts[0]
  const last = pts[pts.length - 1]
  if (!first || !last || pts.length < 2) return ''
  return `${smoothPath(pts)}L${f(last.x)},${f(baseY)}L${f(first.x)},${f(baseY)}Z`
}

/**
 * Records along a series: true where a value beats every earlier one. The first value is a
 * baseline, never a record (as in the workout: no fake celebrations).
 */
export function recordFlags(values: readonly number[], eps = 1e-6): boolean[] {
  let best = -Infinity
  return values.map((v, i) => {
    const pr = i > 0 && v > best + eps
    best = Math.max(best, v)
    return pr
  })
}

export type Range = '3m' | '6m' | '1y' | 'all'
const MONTHS: Record<Exclude<Range, 'all'>, number> = { '3m': 3, '6m': 6, '1y': 12 }

/** First moment a range shows: the same local day `n` months back (start of that day). */
export function rangeStart(range: Range, now: number): number {
  if (range === 'all') return -Infinity
  const d = new Date(now)
  const day = d.getDate()
  d.setHours(0, 0, 0, 0)
  d.setDate(1)
  d.setMonth(d.getMonth() - MONTHS[range])
  // 31 May − 3 months is 28/29 Feb, not 2/3 Mar.
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return d.getTime()
}

/**
 * Ranges worth offering: each one must hide some of the history (else it equals "All") and still
 * leave two sessions to draw a line between. "All" is always offered.
 */
export function availableRanges(xs: readonly number[], now: number): Range[] {
  const out: Range[] = []
  for (const r of ['3m', '6m', '1y'] as const) {
    const from = rangeStart(r, now)
    const inside = xs.filter((x) => x >= from).length
    if (inside >= 2 && inside < xs.length) out.push(r)
  }
  out.push('all')
  return out
}

/** Index of the point nearest to `x` (xs sorted ascending); -1 for no points. */
export function nearest(xs: readonly number[], x: number): number {
  if (xs.length === 0) return -1
  let lo = 0
  let hi = xs.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if ((xs[mid] ?? 0) <= x) lo = mid
    else hi = mid
  }
  return Math.abs(x - (xs[lo] ?? 0)) <= Math.abs((xs[hi] ?? 0) - x) ? lo : hi
}

/**
 * At most `max` points for a long history, so two years of sessions draw a curve, not a comb:
 * equal stretches of time, each keeping its best session, plus the first and the latest session
 * as they are. Every kept point is a real session. A tie goes to the earlier session, the one
 * that set the number: so a stretch that holds a record keeps a record (its first best).
 */
export function thin<T extends Pt>(points: readonly T[], max: number): T[] {
  const n = points.length
  const first = points[0]
  const last = points[n - 1]
  if (n <= max || !first || !last || max < 3) return [...points]
  const span = last.x - first.x
  const buckets = max - 2
  const keep = new Set<number>([0, n - 1])
  let bucket = -1
  let best = -1
  points.forEach((p, i) => {
    const b = span > 0 ? Math.min(buckets - 1, Math.floor(((p.x - first.x) / span) * buckets)) : 0
    if (b !== bucket) {
      if (best >= 0) keep.add(best)
      bucket = b
      best = i
    } else if (p.y > (points[best]?.y ?? -Infinity)) best = i
  })
  keep.add(best)
  return [...keep].sort((a, b) => a - b).map((i) => points[i] as T)
}

/**
 * At most `max` values, keeping the shape: every value but the latest is bucketed and each bucket
 * keeps its highest (a record never disappears from a sparkline), then the latest value ends the
 * line on its own, so it never overwrites a bucket's best.
 */
export function downsample(values: readonly number[], max: number): number[] {
  if (values.length <= max) return [...values]
  const latest = values[values.length - 1] ?? 0
  if (max <= 1) return max === 1 ? [latest] : []
  const out: number[] = []
  const head = values.length - 1
  const buckets = max - 1
  const size = head / buckets
  for (let b = 0; b < buckets; b++) {
    let best = -Infinity
    for (let i = Math.floor(b * size); i < Math.floor((b + 1) * size); i++)
      best = Math.max(best, values[i] ?? -Infinity)
    out.push(best)
  }
  out.push(latest)
  return out
}

/**
 * A sparkline: evenly spaced points (one per session, or each run of sessions' best when there
 * are many), scaled to the box, as a smooth path. A single session is a level line from its
 * dot: the baseline to beat.
 */
export function sparkline(
  values: readonly number[],
  width: number,
  height: number,
  pad = 3,
): { line: string; area: string; last: Pt | null } {
  const vs = downsample(values, 24)
  if (vs.length === 0) return { line: '', area: '', last: null }
  if (vs.length === 1) {
    const y = f(height / 2)
    return {
      line: `M${f(pad)},${y}L${f(width - pad)},${y}`,
      area: '',
      last: { x: pad, y: height / 2 },
    }
  }
  const lo = Math.min(...vs)
  const hi = Math.max(...vs)
  const box = { width, height, top: pad, right: pad, bottom: pad, left: pad }
  const pts = project(
    vs.map((y, x) => ({ x, y })),
    box,
    [0, vs.length - 1],
    [lo, hi],
  )
  return { line: smoothPath(pts), area: areaPath(pts, height), last: pts[pts.length - 1] ?? null }
}
