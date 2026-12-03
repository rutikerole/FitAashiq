import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../../../app/context.ts'
import { region } from '../../../../core/data/regions.ts'
import { weekKey } from '../../../../core/dates.ts'
import { pickLetter, type KeptLetter, type LetterFacts } from '../../../../core/engine/letters.ts'
import type { MuscleGroup } from '../../../../core/types.ts'
import { armGhostGuard } from '../../../../platform/ghostGuard.ts'
import { useReducedMotion } from '../../../../platform/motion.ts'
import { Icon } from '../../../../ui/components/Icon.tsx'
import { useNow } from '../../hooks.ts'
import { dismissLetter, keepLetter, letterDismissed, shownLetter } from './seen.ts'
import styles from './Chitthi.module.css'

/** Flap up, then the letter slides out: then it is simply open. */
export const OPEN_MS = 1100

const WHOLE = 'M12 20.5 4.6 13.3a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.6Z'
const BROKEN =
  'M12 20.5 4.6 13.3a4.6 4.6 0 0 1 6.5-6.6l.9.9-1 3 2.4 1.6-1.4 3.2M12 7.6l.9-.9a4.6 4.6 0 0 1 6.5 6.6L12 20.5'

/**
 * Muscle chitthi (ADR-027): this week's letter from a muscle group, in a sealed envelope. Tap to
 * open it; "Dil se shukriya" puts it away for the week (fa:letter-<week>). Once shown, it is the
 * week's letter, word for word (fa:letter-<week>:shown), while the rules allow it.
 */
export function Chitthi({
  facts,
  deload,
  gentle,
  paused,
  onGone,
}: {
  facts: LetterFacts
  deload: boolean
  gentle: boolean
  /** Paused weeks: a wait that overlaps one never writes "we miss you". */
  paused: ReadonlySet<string>
  /** The letter is put away: where focus goes, if it was on the letter. */
  onGone?: () => void
}) {
  const { profile, plan } = useApp()
  const now = useNow(60_000)
  const week = weekKey(now)
  const still = useReducedMotion()
  const [state, setState] = useState<'sealed' | 'opening' | 'open'>('sealed')
  const [goneWeek, setGoneWeek] = useState<string | null>(() =>
    letterDismissed(week) ? week : null,
  )
  const paper = useRef<HTMLElement>(null)
  const hadFocus = useRef(false)

  useEffect(() => {
    if (state !== 'opening') return
    const t = setTimeout(
      () => {
        setState('open')
      },
      still ? 0 : OPEN_MS,
    )
    return () => {
      clearTimeout(t)
    }
  }, [state, still])
  useEffect(() => {
    // The control pressed went with the letter: keyboard and screen-reader users keep a place.
    if (goneWeek !== null && hadFocus.current) {
      hadFocus.current = false
      onGone?.()
    }
  }, [goneWeek, onGone])
  useEffect(() => {
    // The envelope (the button) is gone: the letter itself takes focus, so it is read out.
    if (state === 'open') paper.current?.focus({ preventScroll: true })
  }, [state])

  const planGroups: MuscleGroup[] = [
    ...new Set((plan?.days ?? []).flatMap((d) => d.slots.map((s) => region(s.region).group))),
  ]
  const letter = pickLetter({
    facts,
    name: profile?.nickname ?? '',
    now,
    weekKey: week,
    deload,
    gentle,
    paused,
    planGroups,
    kept: shownLetter(week),
  })
  const gone = goneWeek === week || letterDismissed(week)
  // Shown: remember it, so the week's letter reads the same tomorrow.
  const keep = letter && !gone ? JSON.stringify(letter.kept) : null
  useEffect(() => {
    if (keep !== null && keep !== JSON.stringify(shownLetter(week)))
      keepLetter(week, JSON.parse(keep) as KeptLetter)
  }, [keep, week])
  if (!letter || gone) return null

  const heart = letter.kind === 'miss' ? BROKEN : WHOLE
  const dismiss = (e: { currentTarget: Element }) => {
    hadFocus.current = document.activeElement === e.currentTarget
    dismissLetter(week)
    armGhostGuard() // the card leaves from under the finger
    setGoneWeek(week)
  }

  if (state === 'open')
    return (
      <article
        ref={paper}
        className={`${styles.paper} ${styles.unfold}`}
        tabIndex={-1}
        aria-label={`Chitthi from ${letter.signoff}`}
      >
        <p className={styles.greeting}>{letter.greeting}</p>
        <p className={styles.body}>{letter.body}</p>
        <p className={styles.signoff}>
          <span>— {letter.signoff}</span>
          <svg className={styles.sigHeart} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d={heart} />
          </svg>
        </p>
        <button type="button" className={styles.thanks} onClick={dismiss}>
          Dil se shukriya
        </button>
      </article>
    )

  return (
    <section className={styles.card} aria-label="Ek chitthi aayi hai">
      <button
        type="button"
        className={`${styles.row} ${state === 'opening' ? styles.opening : ''}`}
        disabled={state === 'opening'}
        onClick={() => {
          setState('opening')
        }}
      >
        <span className={styles.art} aria-hidden="true">
          <span className={styles.back} />
          <span className={styles.peek}>
            <span className={styles.peekText}>{letter.greeting}</span>
          </span>
          <span className={styles.pocket} />
          <span className={styles.flap} />
          <span className={styles.seal}>
            <svg viewBox="0 0 24 24" focusable="false">
              <path d={WHOLE} />
            </svg>
          </span>
        </span>
        <span className={styles.address}>
          <span className="visually-hidden">Chitthi aayi hai. </span>
          <span className={styles.from}>{letter.signoff} ne chitthi likhi hai</span>
          <span className={styles.tap}>Kholo</span>
        </span>
      </button>
      <button type="button" className={styles.dismiss} aria-label="Chitthi hatao" onClick={dismiss}>
        <Icon name="close" size={18} />
      </button>
    </section>
  )
}
