import { useEffect, useId, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { LEVELS, type Rishta } from '../../../../core/engine/rishta.ts'
import { restoreFocus } from '../../../../platform/focus.ts'
import { armGhostGuard } from '../../../../platform/ghostGuard.ts'
import { haptic } from '../../../../platform/haptics.ts'
import { useReducedMotion } from '../../../../platform/motion.ts'
import { SHEET_GUARD_MS } from '../../../../ui/components/Sheet.tsx'
import { cardGone, isChunkGone } from '../../../../app/chunks.ts'
import { reasonOf } from '../../../../app/errors.ts'
import { useToast } from '../../../../ui/components/toastContext.ts'
import type { RishtaCardSheetProps } from '../../../../ui/share/RishtaCardSheet.tsx'
import { LiquidHeart } from './LiquidHeart.tsx'
import styles from './LevelUp.module.css'

/** How long the moment stays before it goes by itself (like a PR's), unless dismissed. */
export const LEVEL_UP_MS = 6500
/** The heart fills, then pops: the burst and the haptic land on the pop. */
const POP_MS = 1150

const HEART_PATH = 'M12 21 3.6 12.8a5 5 0 0 1 7-7.2L12 7l1.4-1.4a5 5 0 0 1 7 7.2Z'

// A fixed burst (no randomness): hearts and gold sparks around the golden angle.
const BURST = Array.from({ length: 30 }, (_, i) => {
  const angle = i * 2.39996 // golden angle, radians
  const reach = 120 + ((i * 37) % 90)
  return {
    heart: i % 3 !== 2,
    gold: i % 2 === 0,
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.9 - 20,
    r: ((i * 53) % 70) - 35,
    s: 0.6 + ((i * 29) % 50) / 100,
    d: (i % 5) * 18,
  }
})

/**
 * The level-up moment (ADR-027): the heart fills to the brim, pops in a burst of hearts and gold,
 * and the new title arrives. Once per level per device (Home decides); reduced motion gets a calm
 * fade with no burst.
 *
 * `onDone` means it was seen: the person dismissed it (the button, Esc, a tap outside the words)
 * or it stayed on a visible page for LEVEL_UP_MS. Removed any other way (the person was already
 * on their way to a workout), it was not seen, and nothing calls back.
 *
 * "Rishta card banao" makes a shareable card of the moment (at Saat Janam, the shaadi card),
 * loaded on tap. While its sheet is open the ceremony waits underneath, its clock stopped; when
 * the sheet closes the ceremony is back with a fresh LEVEL_UP_MS.
 */
export function LevelUp({
  rishta,
  level,
  onShown,
  onDone,
}: {
  rishta: Rishta
  level: number
  /** It is on screen (not yet seen: see onDone). */
  onShown: () => void
  /** Seen: dismissed by the person, or gone by itself after LEVEL_UP_MS on a visible page. */
  onDone: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const still = useReducedMotion()
  // Closed by the person: the overlay leaves from under a finger, so the screen beneath is guarded.
  const byPerson = useRef(false)
  const titleId = useId()
  const lineId = useId()
  const toast = useToast()
  // The card sheet (a lazy chunk) and whether it is open; while it is, the ceremony stays.
  const [CardSheet, setCardSheet] = useState<ComponentType<RishtaCardSheetProps> | null>(null)
  const [opening, setOpening] = useState(false)
  const cardOpen = useRef(false)
  const leave = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const countdown = useRef<() => void>(() => undefined)
  const def = LEVELS[level - 1] ?? LEVELS[0]
  const top = level === LEVELS.length
  // Latest callbacks, without re-running the open/close effect.
  const done = useRef(onDone)
  const shown = useRef(onShown)
  useEffect(() => {
    done.current = onDone
    shown.current = onShown
  }, [onDone, onShown])

  useEffect(() => {
    const el = dialog.current
    const opener = document.activeElement
    if (el && !el.open) {
      if (typeof el.showModal === 'function') el.showModal()
      else el.setAttribute('open', '') // no native modal: shown all the same
    }
    armGhostGuard(SHEET_GUARD_MS)
    button.current?.focus()
    shown.current()
    // A tap on the overlay itself, outside the words and the button, dismisses it too (a
    // pointer convenience, as on a sheet; Esc and the button cover the keyboard).
    const onBackdrop = (e: MouseEvent) => {
      if (e.target !== el) return
      byPerson.current = true
      done.current()
    }
    el?.addEventListener('click', onBackdrop)
    const pop = setTimeout(
      () => {
        haptic('pr')
      },
      still ? 0 : POP_MS,
    )
    // Goes by itself only once it has had its moment on a visible page: a phone put away
    // mid-ceremony finds it still there. Never while its card is being made.
    const wait = () => {
      clearTimeout(leave.current)
      leave.current = setTimeout(() => {
        if (cardOpen.current) return
        if (document.visibilityState === 'hidden') wait()
        else done.current()
      }, LEVEL_UP_MS)
    }
    countdown.current = wait
    wait()
    return () => {
      el?.removeEventListener('click', onBackdrop)
      clearTimeout(pop)
      clearTimeout(leave.current)
      countdown.current = () => undefined
      if (el?.open) {
        if (typeof el.close === 'function') el.close()
        else el.removeAttribute('open')
      }
      // Only a close by the person arms the guard. Gone by itself, nothing was pressed, and a tap
      // that was waiting for it to go (the tab the person reached for) must go through. Removed
      // because the person already left Home (Start tapped as it appeared), the next screen's
      // first tap is theirs too.
      if (byPerson.current) armGhostGuard()
      restoreFocus(opener)
    }
    // Opened once per mount; `still` only times the haptic.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dismiss = () => {
    byPerson.current = true
    onDone()
  }

  // Saat Janam, the top: its card is the shaadi card (core/fun/shaadi.ts, SHAADI_LEVEL). Below it
  // the button says "Rishta card banao", so the sheet opens on the level card even when a year
  // since the first date also offers the shaadi card (one tap away there).
  const shaadi = top
  async function openCard() {
    if (opening) return
    // The person is making the card: the ceremony waits for them.
    cardOpen.current = true
    clearTimeout(leave.current)
    setOpening(true)
    try {
      const { RishtaCardSheet } = await import('../../../../ui/share/RishtaCardSheet.tsx')
      setCardSheet(() => RishtaCardSheet)
    } catch (err) {
      cardOpen.current = false
      countdown.current()
      const card = shaadi ? 'Shaadi card' : 'Rishta card'
      // Its code is gone after an update (or unreachable offline): the story card's rules
      // (chunks.ts), never "reload and try again" mid-workout (device pass 83). A genuine error
      // in code that did load is said as it is, with no reload, which would not fix it.
      if (isChunkGone(err)) toast(await cardGone(card), 'plain')
      else toast(`${card} nahi khula (${reasonOf(err)}). Dobara try karo.`, 'plain')
    } finally {
      setOpening(false)
    }
  }
  const closeCard = () => {
    setCardSheet(null)
    cardOpen.current = false
    countdown.current() // a fresh LEVEL_UP_MS, as if it had just appeared
  }

  return (
    <dialog
      ref={dialog}
      className={`${styles.overlay} ${top ? styles.gold : ''}`}
      aria-labelledby={titleId}
      aria-describedby={lineId}
      onCancel={(e) => {
        e.preventDefault()
        // Esc on the card sheet above closes that sheet, not the ceremony.
        if (e.target !== e.currentTarget) return
        dismiss()
      }}
    >
      <div className={styles.rays} aria-hidden="true" />
      <div className={styles.stage}>
        <div className={styles.rings} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className={styles.burst} aria-hidden="true">
          {BURST.map((p, i) => (
            <span
              key={i}
              className={`${styles.bit} ${p.gold ? styles.bitGold : ''}`}
              style={
                {
                  '--x': `${String(Math.round(p.x))}px`,
                  '--y': `${String(Math.round(p.y))}px`,
                  '--r': `${String(p.r)}deg`,
                  '--s': String(p.s),
                  '--d': `${String(p.d)}ms`,
                } as CSSProperties
              }
            >
              {p.heart ? (
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d={HEART_PATH} />
                </svg>
              ) : (
                <i />
              )}
            </span>
          ))}
        </div>
        <div className={styles.heart}>
          <LiquidHeart fill={1} level={level} gold={top} size={156} />
          <span className={styles.numeral} aria-hidden="true">
            {level}
          </span>
        </div>
      </div>
      <div className={styles.content}>
        <p className={styles.kicker}>Rishta level up</p>
        <p className={styles.step}>
          Level {level} of {LEVELS.length}
        </p>
        <h2 id={titleId} className={styles.title}>
          {def?.name}
        </h2>
        <p id={lineId} className={styles.line}>
          {def?.line}
        </p>
        <ol className={styles.pips} aria-hidden="true">
          {LEVELS.map((l) => (
            <li
              key={l.level}
              className={
                l.level < level ? styles.pipOn : l.level === level ? styles.pipNow : undefined
              }
            />
          ))}
        </ol>
        {rishta.next && rishta.level === level ? (
          <p className={styles.next}>
            Agla padaav: <strong>{rishta.next.name}</strong>
          </p>
        ) : null}
        <button ref={button} type="button" className={styles.btn} onClick={dismiss}>
          Haan, pakka!
        </button>
        <button
          type="button"
          className={styles.cardBtn}
          aria-busy={opening}
          onClick={() => {
            void openCard()
          }}
        >
          {shaadi ? 'Shaadi card banao' : 'Rishta card banao'}
        </button>
      </div>
      {CardSheet ? (
        <CardSheet
          rishta={rishta}
          level={level}
          opensOn={shaadi ? 'shaadi' : 'level'}
          onClose={closeCard}
        />
      ) : null}
    </dialog>
  )
}
