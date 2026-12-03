import { Fragment, useId } from 'react'
import { exercise } from '../../../../core/engine/candidates.ts'
import { sparkline } from '../../../../core/stats/chart.ts'
import type { LiftRecord } from '../../../../core/stats/records.ts'
import { formatWeight, toDisplayWeight, type Units } from '../../../../core/units.ts'
import { PER_HAND, perHand } from '../../../../core/perHand.ts'
import styles from './RecordsWall.module.css'

const W = 160
const H = 40

/**
 * Every session's value, as a small curve that fills its tile. Decorative: the numbers beside
 * it say the same in words. The best point is gold when it is also the latest.
 */
export function Sparkline({ values, tall = false }: { values: readonly number[]; tall?: boolean }) {
  const fill = useId()
  const h = tall ? 56 : H
  const { line, area, last } = sparkline(values, W, h, 4)
  const atBest = values.length > 1 && (values[values.length - 1] ?? 0) >= Math.max(...values)
  return (
    <span className={styles.sparkWrap} aria-hidden="true">
      <svg
        className={styles.spark}
        viewBox={`0 0 ${String(W)} ${String(h)}`}
        preserveAspectRatio="none"
        height={h}
        focusable="false"
      >
        <defs>
          <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={styles.fillTop} />
            <stop offset="1" className={styles.fillBottom} />
          </linearGradient>
        </defs>
        {area ? <path d={area} fill={`url(#${fill})`} /> : null}
        <path
          d={line}
          className={
            values.length === 1 ? `${styles.sparkLine} ${styles.baseline}` : styles.sparkLine
          }
        />
      </svg>
      {/* The stretched SVG would squash a circle: the end dot is drawn on top, unstretched. */}
      {last ? (
        <span
          className={atBest ? styles.dotBest : styles.dot}
          style={{ left: `${String((last.x / W) * 100)}%`, top: `${String((last.y / h) * 100)}%` }}
        />
      ) : null}
    </span>
  )
}

/** "100 kg × 5": the set behind a record, in the person's unit. */
function fromSet(r: LiftRecord, units: Units): string {
  const { kg, reps } = r.bestSet
  return `${String(toDisplayWeight(kg ?? 0, units))} × ${String(reps ?? 0)}`
}

function value(r: LiftRecord, units: Units): { n: string; tag: string; from: string | null } {
  switch (r.metric) {
    case 'e1rm':
      return { n: formatWeight(r.best, units), tag: 'e1RM', from: `${fromSet(r, units)} se` }
    case 'kg':
      return {
        n: formatWeight(r.best, units),
        tag: 'max',
        from: `${String(r.bestSet.reps ?? 0)} reps`,
      }
    case 'reps':
      return { n: String(r.best), tag: 'reps', from: null }
    case 'sec':
      return { n: `${String(r.best)} s`, tag: 'hold', from: null }
  }
}

/**
 * What a run of tiles is measured by. The wall is ranked in tiers of one measure each
 * (wallTier), so when the measure changes part-way, a caption says so: an estimate is never
 * read as if it were the same kind of number as the heaviest weight beside it.
 */
const KIND: Record<LiftRecord['metric'], string> = {
  e1rm: 'Andaazan 1RM',
  kg: 'Sabse bhaari weight',
  reps: 'Sabse zyada reps',
  sec: 'Sabse lamba hold',
}

const GAIN_WORD: Record<LiftRecord['metric'], string> = {
  e1rm: 'stronger',
  kg: 'heavier',
  reps: 'more reps',
  sec: 'longer hold',
}

function Gain({ r }: { r: LiftRecord }) {
  if (r.gain === null) return <span className={styles.gain}>Pehli date. Baseline set.</span>
  if (r.gain <= 0) return <span className={styles.gain}>Shuruaat jitna. Agla record tumhara.</span>
  return (
    <span className={styles.gain} data-up>
      <span className={`${styles.pct} num`}>+{r.gain}%</span> {GAIN_WORD[r.metric]}{' '}
      <span className={styles.since}>since you started</span>
    </span>
  )
}

/**
 * The records wall: the top lifts as trophies, each a link to its strength curve. A dumbbell
 * pair's weight reads "/haath", read "per hand" (src/core/perHand.ts): it is the weight of one of the two dumbbells.
 */
export function RecordsWall({ records, units }: { records: readonly LiftRecord[]; units: Units }) {
  return (
    <ol className={styles.wall}>
      {records.map((r, i) => {
        const v = value(r, units)
        const e = exercise(r.exerciseId)
        const hand = (r.metric === 'e1rm' || r.metric === 'kg') && perHand(e)
        const prev = records[i - 1]
        const caption = i > 0 && prev && prev.metric !== r.metric ? KIND[r.metric] : null
        return (
          <Fragment key={r.exerciseId}>
            {caption ? (
              // Visual only: each tile's own tag ("e1RM", "max") says the same to a screen reader.
              <li className={styles.kind} aria-hidden="true">
                {caption}
              </li>
            ) : null}
            <li className={i === 0 ? styles.heroItem : undefined}>
              <a
                className={styles.tile}
                data-first={i === 0 || undefined}
                href={`#/progress/exercise/${r.exerciseId}`}
              >
                <span className={styles.head}>
                  {/* The ordered list already says "1 of 5". */}
                  <span className={styles.rank} aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className={styles.name}>{e.name}</span>
                </span>
                <span className={styles.value}>
                  <span className={styles.amount}>
                    <span className={`${styles.n} num`}>{v.n}</span>
                    {hand ? (
                      <span className={styles.hand}>
                        <span aria-hidden="true">{PER_HAND.shown}</span>
                        <span className="visually-hidden">{PER_HAND.spoken}</span>
                      </span>
                    ) : null}
                  </span>{' '}
                  <span className={styles.tag}>{v.tag}</span>
                  {v.from ? <span className={styles.from}>{v.from}</span> : null}
                </span>
                <Sparkline values={r.values} tall={i === 0} />
                <Gain r={r} />
              </a>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}
