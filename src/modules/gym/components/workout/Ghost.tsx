import type { Said } from '../../../../core/perHand.ts'
import { Spoken } from '../../../../ui/components/Spoken.tsx'
import styles from './Ghost.module.css'

/** What the logger shows about the set's ghost (ADR-028). */
export type GhostView =
  /** Racing last time: its numbers, and the live line ("+2.5 kg" / "vs last time"). */
  | {
      kind: 'race'
      was: string
      line: { main: Said; sub: string } | null
      ahead: boolean
      /** The set being raced (1-based): the right side is scoped to it, never to the last one. */
      setNo: number
    }
  /** A set past last time's last one. */
  | { kind: 'bonus' }
  /** Deload weeks are light on purpose: no race. */
  | { kind: 'deload' }

/** The ghost: last time's you. Drawn in code (no icon font, no image). */
export function GhostGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg
      className={styles.glyph}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 21V11a7 7 0 0 1 14 0v10l-2.33-1.6L14.33 21 12 19.4 9.67 21l-2.34-1.6Z" />
      <circle cx="9.5" cy="11" r="1.25" />
      <circle cx="14.5" cy="11" r="1.25" />
    </svg>
  )
}

/**
 * One fixed-height line above the steppers: last time's set on the left, the live comparison on
 * the right. Its height never changes with the text, so "Set done" never moves under a thumb.
 */
export function GhostLine({ view }: { view: GhostView }) {
  if (view.kind !== 'race')
    return (
      <div className={styles.line}>
        <GhostGlyph size={22} />
        <p className={styles.note}>
          {view.kind === 'deload'
            ? 'Deload hafta: aaj purane tu se race nahi, bas recovery.'
            : 'Bonus set: purana tu yahan tak nahi aaya tha.'}
        </p>
      </div>
    )
  return (
    <div className={`${styles.line} ${view.ahead ? styles.ahead : ''}`}>
      <GhostGlyph size={22} />
      <p className={styles.was}>
        <span className={styles.who}>Purana tu </span>
        <span className={`${styles.value} num`}>{view.was}</span>
      </p>
      {view.line ? (
        // Scoped to the set about to be lifted ("Set 2 ka target"), so it can't read as a verdict
        // on the set just done, which the rest line speaks to. Screen readers keep the full words.
        <p key={view.line.main.shown} className={styles.delta}>
          <span className="visually-hidden">. </span>
          <span className={styles.kicker}>
            Set {view.setNo} {view.ahead ? 'vs purana tu' : 'ka target'}
          </span>
          <span className="visually-hidden">: </span>
          <span className={`${styles.main} num`}>
            <Spoken {...view.line.main} />
          </span>
          <span className="visually-hidden"> {view.line.sub}</span>
        </p>
      ) : null}
    </div>
  )
}
