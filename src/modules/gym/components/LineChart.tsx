import styles from './LineChart.module.css'

export interface Point {
  x: number
  y: number
}

/**
 * Minimal SVG line chart (no library, RESEARCH §F.5). Optional smoothed trend line on top.
 * Pairs with a text summary for screen readers (`label`).
 */
export function LineChart({
  points,
  trend,
  label,
  height = 140,
  format,
}: {
  points: readonly Point[]
  trend?: readonly Point[]
  label: string
  height?: number
  format: (y: number) => string
}) {
  const width = 320
  const pad = { l: 8, r: 8, t: 16, b: 16 }
  if (points.length === 0) return null
  const xs = points.map((p) => p.x)
  const ys = [...points, ...(trend ?? [])].map((p) => p.y)
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)]
  const spread = Math.max(...ys) - Math.min(...ys)
  const [y0, y1] = [Math.min(...ys) - spread * 0.15 - 0.5, Math.max(...ys) + spread * 0.15 + 0.5]
  const sx = (x: number) => pad.l + ((x - x0) / (x1 - x0 || 1)) * (width - pad.l - pad.r)
  const sy = (y: number) => pad.t + (1 - (y - y0) / (y1 - y0 || 1)) * (height - pad.t - pad.b)
  const path = (ps: readonly Point[]) =>
    ps.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('')
  const last = points[points.length - 1]
  return (
    <figure className={styles.figure}>
      <svg
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        className={styles.svg}
        role="img"
        aria-label={label}
      >
        <line
          x1={pad.l}
          x2={width - pad.r}
          y1={height - pad.b}
          y2={height - pad.b}
          className={styles.axis}
        />
        <path d={path(points)} className={trend ? styles.raw : styles.line} />
        {trend && trend.length > 1 ? <path d={path(trend)} className={styles.line} /> : null}
        {points.map((p) => (
          <circle
            key={p.x}
            cx={sx(p.x)}
            cy={sy(p.y)}
            r={trend ? 2 : 3}
            className={trend ? styles.rawDot : styles.dot}
          />
        ))}
        {last ? (
          <text x={Math.min(sx(last.x), width - 40)} y={sy(last.y) - 8} className={styles.label}>
            {format(last.y)}
          </text>
        ) : null}
      </svg>
    </figure>
  )
}
