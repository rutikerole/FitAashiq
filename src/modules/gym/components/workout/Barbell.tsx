import { useEffect, useState } from 'react'
import { layoutPlates, plateLabel, type PlacedPlate } from '../../../../core/barbell.ts'
import type { Units } from '../../../../core/units.ts'
import { useReducedMotion } from '../../../../platform/motion.ts'
import styles from './Barbell.module.css'

// Drawing units: a bar 320 wide, 52 tall. The sleeves start at the collars and run to the ends.
const W = 320
const H = 52
const MID = H / 2
const COLLAR_AT = 70 // from the centre to the collar's inner face
const COLLAR_W = 5
const SLEEVE = W / 2 - COLLAR_AT - COLLAR_W - 4 // plate room, short of the bar's end cap
const PLATE_H = 50
/** A plate that came off stays this long, sliding away. */
const LEAVE_MS = 360

interface Keyed extends PlacedPlate {
  key: string
}

/**
 * The bar as it should be loaded: IWF-coloured plates per side, sized by weight, sliding on and
 * off as the weight changes. The text alternative is the per-side list (ADR-028).
 */
export function Barbell({ plates, units }: { plates: readonly number[]; units: Units }) {
  const reduced = useReducedMotion()
  const unit = units === 'metric' ? 'kg' : 'lb'
  const placed: Keyed[] = layoutPlates(plates, units, { sleeve: SLEEVE, height: PLATE_H }).map(
    (p, i) => ({ ...p, key: `${String(i)}:${String(p.weight)}` }),
  )
  const sig = placed.map((p) => p.key).join('|')
  // Plates that just came off keep sliding away for a moment (state derived during render).
  const [prev, setPrev] = useState({ sig, placed })
  const [leaving, setLeaving] = useState<Keyed[]>([])
  if (prev.sig !== sig) {
    const kept = new Set(placed.map((p) => p.key))
    const gone = new Map<string, Keyed>()
    if (!reduced)
      for (const p of [...leaving, ...prev.placed]) if (!kept.has(p.key)) gone.set(p.key, p)
    setPrev({ sig, placed })
    setLeaving([...gone.values()])
  }
  useEffect(() => {
    if (leaving.length === 0) return
    const t = setTimeout(() => {
      setLeaving([])
    }, LEAVE_MS)
    return () => {
      clearTimeout(t)
    }
  }, [leaving])

  const label = plates.length === 0 ? 'Empty bar' : `Per side: ${plates.join(' + ')} ${unit}`
  const side = (list: readonly Keyed[], cls: string, leaving: boolean) =>
    list.map((p) => (
      <g
        key={p.key}
        className={styles.slot}
        style={{ transform: `translateX(${String(p.x)}px)` }}
        data-plate={p.weight}
        data-leaving={leaving ? '' : undefined}
      >
        <g className={cls}>
          <rect
            className={`${styles.plate} ${styles[p.color]}`}
            y={MID - p.h / 2}
            width={p.w}
            height={p.h}
            rx={Math.min(2.5, p.w / 2)}
          />
          {p.w >= 4 ? (
            <rect
              className={styles.shine}
              x={p.w * 0.18}
              y={MID - p.h / 2 + 3}
              width={Math.max(1, p.w * 0.16)}
              height={Math.max(0, p.h - 6)}
              rx={0.5}
            />
          ) : null}
        </g>
      </g>
    ))
  const plateGroups = (
    <>
      {side(leaving, styles.leave ?? '', true)}
      {side(placed, styles.enter ?? '', false)}
    </>
  )
  return (
    <div className={styles.wrap} role="img" aria-label={label}>
      <svg className={styles.svg} viewBox={`0 0 ${String(W)} ${String(H)}`} aria-hidden="true">
        {/* The shaft, knurled in the middle where the hands go. */}
        <rect className={styles.shaft} x={4} y={MID - 2} width={W - 8} height={4} rx={2} />
        <rect className={styles.knurl} x={W / 2 - 44} y={MID - 2} width={88} height={4} />
        {/* Sleeves and collars. */}
        <rect
          className={styles.sleeve}
          x={0}
          y={MID - 4.5}
          width={W / 2 - COLLAR_AT}
          height={9}
          rx={2}
        />
        <rect
          className={styles.sleeve}
          x={W / 2 + COLLAR_AT}
          y={MID - 4.5}
          width={W / 2 - COLLAR_AT}
          height={9}
          rx={2}
        />
        <rect
          className={styles.collar}
          x={W / 2 - COLLAR_AT - COLLAR_W}
          y={MID - 8}
          width={COLLAR_W}
          height={16}
          rx={2}
        />
        <rect
          className={styles.collar}
          x={W / 2 + COLLAR_AT}
          y={MID - 8}
          width={COLLAR_W}
          height={16}
          rx={2}
        />
        <g transform={`translate(${String(W / 2 + COLLAR_AT + COLLAR_W)} 0)`}>{plateGroups}</g>
        <g transform={`translate(${String(W / 2 - COLLAR_AT - COLLAR_W)} 0) scale(-1 1)`}>
          {plateGroups}
        </g>
      </svg>
      <span className={styles.label} aria-hidden="true">
        {plates.length === 0 ? (
          'Empty bar'
        ) : (
          <>
            <span className="num">{plateLabel(plates)}</span>
            <span className={styles.per}>{unit} / side</span>
          </>
        )}
      </span>
    </div>
  )
}
