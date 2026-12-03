import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { MONTHS } from '../../../../core/stats/calendar.ts'
import {
  areaPath,
  availableRanges,
  nearest,
  niceTicks,
  project,
  rangeStart,
  smoothPath,
  thin,
  type Range,
} from '../../../../core/stats/chart.ts'
import { useReducedMotion } from '../../../../platform/motion.ts'
import { Segmented } from '../../../../ui/components/Controls.tsx'
import styles from './StrengthChart.module.css'

export interface ChartPoint {
  x: number
  y: number
  /** A new best (gold marker). */
  record: boolean
}

const W = 320
const H = 196
const BOX = { width: W, height: H, top: 14, right: 38, bottom: 24, left: 6 }
const RANGE_LABEL: Record<Range, [string, string]> = {
  '3m': ['3M', '3 months'],
  '6m': ['6M', '6 months'],
  '1y': ['1Y', '1 year'],
  all: ['All', 'All time'],
}
/** The draw-on, in ms (CSS); markers pop in as the line reaches them. */
const DRAW = 1000
/** Beyond this many sessions in view, each stretch of time shows its best session. */
const MAX_POINTS = 40

const day = (t: number) => {
  const d = new Date(t)
  return `${String(d.getDate())} ${MONTHS[d.getMonth()] ?? ''} ${String(d.getFullYear())}`
}
const axisDay = (t: number, long: boolean) => {
  const d = new Date(t)
  const m = MONTHS[d.getMonth()] ?? ''
  return long
    ? `${m} ’${String(d.getFullYear() % 100).padStart(2, '0')}`
    : `${String(d.getDate())} ${m}`
}

/**
 * A strength curve (ADR-030): one point per session, a gradient under a smooth line that never
 * overshoots the data, gold markers on new bests, and a scrubber. The scrubber is a slider:
 * a finger or a mouse drags it, the arrow keys step it, and a screen reader hears each session's
 * date and value. It draws itself on (not with reduced motion).
 */
export function StrengthChart({
  points,
  unit,
  spokenUnit = unit,
  decimals,
  label,
  now,
}: {
  points: readonly ChartPoint[]
  unit: string
  /** How a screen reader says the unit, when not as shown ("kg per hand" for "kg/haath"). */
  spokenUnit?: string
  decimals: number
  /** What is plotted, e.g. "Barbell Back Squat, best estimated 1RM per session". */
  label: string
  now: number
}) {
  const id = useId()
  const reduced = useReducedMotion()
  const ranges = useMemo(
    () =>
      availableRanges(
        points.map((p) => p.x),
        now,
      ),
    [points, now],
  )
  const [chosen, setRange] = useState<Range>('all')
  const range = ranges.includes(chosen) ? chosen : 'all'
  const [active, setActive] = useState<number | null>(null)
  const dragging = useRef(false)
  /** Where the scrubber was before this touch: a touch that turns into a page scroll goes back. */
  const beforeTouch = useRef<number | null>(null)
  const surface = useRef<HTMLDivElement>(null)

  const view = useMemo(() => {
    const from = rangeStart(range, now)
    const inRange = points.filter((p) => p.x >= from)
    const shown = thin(inRange, MAX_POINTS)
    const ys = shown.map((p) => p.y)
    const ticks = niceTicks(Math.min(...ys), Math.max(...ys), 4, { integer: decimals === 0 })
    const y0 = ticks[0] ?? 0
    const y1 = ticks[ticks.length - 1] ?? 1
    const x0 = shown[0]?.x ?? 0
    const x1 = shown[shown.length - 1]?.x ?? 1
    const pts = project(shown, BOX, [x0, x1], [y0, y1])
    return {
      shown,
      thinned: shown.length < inRange.length,
      sessions: inRange.length,
      pts,
      ticks: ticks.map((t) => ({
        t,
        y: project([{ x: x0, y: t }], BOX, [x0, x1], [y0, y1])[0]?.y ?? 0,
      })),
      line: smoothPath(pts),
      area: areaPath(pts, H - BOX.bottom),
      x0,
      x1,
      long: x1 - x0 > 120 * 86_400_000,
    }
  }, [points, range, now, decimals])

  const n = view.shown.length
  const num = (y: number) => y.toFixed(decimals).replace(/\.0+$/, '')
  const fmt = (y: number) => `${num(y)} ${unit}`
  const at = active === null ? null : Math.min(active, n - 1)
  const valueText = (i: number) => {
    const p = view.shown[i]
    if (!p) return ''
    return `${day(p.x)}: ${num(p.y)} ${spokenUnit}${p.record ? ', naya record' : ''}`
  }

  const pick = (clientX: number) => {
    const el = surface.current
    if (!el || n === 0) return
    const rect = el.getBoundingClientRect()
    const vx = ((clientX - rect.left) / Math.max(1, rect.width)) * W
    const plot = W - BOX.left - BOX.right
    const x = view.x0 + ((vx - BOX.left) / plot) * (view.x1 - view.x0)
    setActive(
      nearest(
        view.shown.map((p) => p.x),
        x,
      ),
    )
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    beforeTouch.current = active
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    pick(e.clientX)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging.current || e.pointerType === 'mouse') pick(e.clientX)
  }
  const onPointerEnd = () => {
    dragging.current = false
  }
  // The browser took the gesture over (a vertical page scroll, `touch-action: pan-y`): it was
  // never a scrub, so the scrub line doesn't stay behind.
  const onPointerCancel = () => {
    dragging.current = false
    setActive(beforeTouch.current)
  }
  const onPointerLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && document.activeElement !== e.currentTarget) setActive(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = at ?? n - 1
    const next =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown'
        ? cur - 1
        : e.key === 'ArrowRight' || e.key === 'ArrowUp'
          ? cur + 1
          : e.key === 'PageDown'
            ? cur - 5
            : e.key === 'PageUp'
              ? cur + 5
              : e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? n - 1
                  : null
    if (next === null) return
    e.preventDefault()
    setActive(Math.max(0, Math.min(n - 1, next)))
  }

  // The label rides on the latest session until someone scrubs.
  const tipAt = at ?? n - 1
  const tip = view.shown[tipAt]
  const tipPt = view.pts[tipAt]
  const scrubPt = at === null ? null : view.pts[at]
  const clip = `${id}-clip`
  const fill = `${id}-fill`
  const animate = !reduced

  return (
    <div className={styles.chart}>
      {ranges.length > 1 ? (
        <div className={styles.ranges}>
          <Segmented
            label="Chart range"
            value={range}
            onChange={(r) => {
              setRange(r)
              setActive(null)
            }}
            options={ranges.map((r) => ({
              value: r,
              label: (
                <>
                  <span aria-hidden="true">{RANGE_LABEL[r][0]}</span>
                  <span className="visually-hidden">{RANGE_LABEL[r][1]}</span>
                </>
              ),
            }))}
          />
        </div>
      ) : null}
      <div
        ref={surface}
        className={styles.surface}
        role="slider"
        tabIndex={0}
        aria-label={`${label}${view.thinned ? ', best session of each stretch' : ''}. Scrub through sessions`}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={(at ?? n - 1) + 1}
        aria-valuetext={valueText(at ?? n - 1)}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setActive((a) => a ?? n - 1)
        }}
        onBlur={() => {
          setActive(null)
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerLeave}
      >
        <svg
          className={styles.svg}
          viewBox={`0 0 ${String(W)} ${String(H)}`}
          aria-hidden="true"
          focusable="false"
          data-animate={animate || undefined}
        >
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className={styles.fillTop} />
              <stop offset="1" className={styles.fillBottom} />
            </linearGradient>
            <clipPath id={clip}>
              <rect
                key={`reveal-${range}`}
                x="0"
                y="0"
                width={W}
                height={H}
                className={animate ? styles.reveal : undefined}
              />
            </clipPath>
          </defs>
          {view.ticks.map(({ t, y }) => (
            <g key={t}>
              <line x1={BOX.left} x2={W - BOX.right} y1={y} y2={y} className={styles.grid} />
              <text x={W - BOX.right + 6} y={y + 4} className={styles.tick}>
                {t}
              </text>
            </g>
          ))}
          <text x={BOX.left} y={H - 6} className={styles.axis}>
            {axisDay(view.x0, view.long)}
          </text>
          <text x={W - BOX.right} y={H - 6} className={`${styles.axis} ${styles.axisEnd}`}>
            {axisDay(view.x1, view.long)}
          </text>
          <g clipPath={`url(#${clip})`}>
            <path d={view.area} fill={`url(#${fill})`} />
            <path d={view.line} className={styles.glow} />
            <path d={view.line} className={styles.line} />
          </g>
          <g key={`marks-${range}`}>
            {view.pts.map((p, i) =>
              view.shown[i]?.record ? (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={4}
                  className={`${styles.record} ${animate ? styles.pop : ''}`}
                  style={
                    animate
                      ? { animationDelay: `${String(Math.round((p.x / W) * DRAW))}ms` }
                      : undefined
                  }
                />
              ) : null,
            )}
            {view.pts.length > 0 ? (
              <circle
                cx={view.pts[n - 1]?.x}
                cy={view.pts[n - 1]?.y}
                r={4.5}
                className={`${view.shown[n - 1]?.record ? styles.record : styles.last} ${animate ? styles.pop : ''}`}
                style={animate ? { animationDelay: `${String(DRAW)}ms` } : undefined}
              />
            ) : null}
          </g>
          {scrubPt ? (
            <g className={styles.scrub}>
              <line x1={scrubPt.x} x2={scrubPt.x} y1={0} y2={H - BOX.bottom} />
              <circle cx={scrubPt.x} cy={scrubPt.y} r={7} />
            </g>
          ) : null}
        </svg>
        {tip && tipPt ? (
          <div
            className={styles.tip}
            data-scrubbing={at !== null || undefined}
            aria-hidden="true"
            style={{
              left: `${String((tipPt.x / W) * 100)}%`,
              transform: `translateX(-${String(Math.round((tipPt.x / W) * 100))}%)`,
            }}
          >
            <span className={styles.tipValue}>{fmt(tip.y)}</span>
            <span className={styles.tipDate}>
              {day(tip.x)}
              {tip.record ? <span className={styles.tipRecord}> · ★ record</span> : null}
            </span>
          </div>
        ) : null}
      </div>
      <p className={styles.hint} aria-hidden="true">
        {view.thinned
          ? `${String(view.sessions)} sessions: har point us daur ka best. Ungli phirao, gold = naya record.`
          : 'Ungli phirao: har session ka number. Gold = naya record.'}
      </p>
    </div>
  )
}
