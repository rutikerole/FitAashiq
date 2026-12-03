import { useLiveQuery } from 'dexie-react-hooks'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { cardGone } from '../../../app/chunks.ts'
import { reasonOf } from '../../../app/errors.ts'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { recordsBySession, rishta } from '../../../core/engine/rishta.ts'
import { streakGoalFor } from '../../../core/stats/streak.ts'
import {
  enoughHistory,
  MIN_WEEKS,
  weeksSoFar,
  wrapped,
  wrappedWindows,
  type WrappedWindow,
} from '../../../core/stats/wrapped.ts'
import { db, weekOf, type SetRow } from '../../../db/db.ts'
import { useReducedMotion } from '../../../platform/motion.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Segmented } from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { saalCards, saalFileName, type SaalCard } from '../../../ui/share/saalCards.ts'
import type { SaalCardSheetProps } from '../../../ui/share/SaalCardSheet.tsx'
import { SaalHero } from '../components/saal/SaalHero.tsx'
import { markSaalSeen, saalEdition } from './saalSeen.ts'
import styles from './Saal.module.css'

/** The year's raw material: one read of the logs, the records and the Rishta ladder. */
interface Base {
  sessions: { id: string; startedAt: number; endedAt: number | null; planId: string }[]
  sets: SetRow[]
  records: Map<string, string[]>
  reachedAt: (number | null)[]
  paused: Set<string>
  firstAt: number | null
}

/** A breath between the heavy steps: a tap can slip between them on a slow phone. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Everything the year needs, read once: finished sessions, every set, the records and the
 * Rishta, worked out exactly as Home's Rishta card does (useHistory.ts).
 */
function useBase(goal: number, youthNow: boolean): Base | undefined {
  return useLiveQuery(async () => {
    const [sessions, sets, plans, flags] = await Promise.all([
      db.sessions.where('status').equals('done').toArray(),
      db.sets.toArray(),
      db.plans.toArray(),
      db.weekFlags.toArray(),
    ])
    await breathe()
    const paused = new Set(flags.map(weekOf))
    const youth = new Map(plans.map((p) => [p.id, p.modes.youth]))
    const noEstimate = (planId: string) => youth.get(planId) ?? youthNow
    const planGoals = new Map(plans.map((p) => [p.id, streakGoalFor(null, p.daysPerWeek)]))
    const records = recordsBySession(sessions, sets, noEstimate)
    await breathe()
    const r = rishta({
      sessions,
      sets,
      goal,
      planGoal: (id) => planGoals.get(id),
      paused,
      noEstimate,
      now: Date.now(),
      records,
    })
    const firstAt = sessions.reduce<number | null>(
      (min, s) => (min === null || s.startedAt < min ? s.startedAt : min),
      null,
    )
    return { sessions, sets, records, reachedAt: r.reachedAt, paused, firstAt }
  }, [goal, youthNow])
}

const close = () => {
  // Back to wherever the story was opened from (Progress or Yaadein); Progress when opened
  // straight from a link.
  if (window.history.length > 1) window.history.back()
  else navigate('/progress', { replace: true })
}

/**
 * "Saal bhar ka ishq" (ADR-034): the year as a story of full-screen cards, each one shareable
 * as a 1080 × 1920 PNG. A lazy screen; its card drawing is a second lazy chunk, loaded on Share.
 */
export function Saal() {
  const { plan, settings } = useApp()
  const goal = streakGoalFor(settings.streakGoal, plan?.daysPerWeek ?? 3)
  const youth = plan?.modes.youth === true
  const base = useBase(goal, youth)
  const [now] = useState(() => Date.now())
  const [picked, setPicked] = useState<string | null>(null)
  const windows = useMemo(() => (base ? wrappedWindows(base.firstAt, now) : []), [base, now])
  const win = windows.find((w) => w.key === picked) ?? windows[0]
  const year = useMemo(
    () =>
      base && win
        ? wrapped({
            window: win,
            sessions: base.sessions,
            sets: base.sets,
            records: base.records,
            reachedAt: base.reachedAt,
            goal,
            paused: base.paused,
            targets: plan?.targets ?? {},
            noEstimate: youth,
            units: settings.units,
          })
        : null,
    [base, win, goal, plan?.targets, youth, settings.units],
  )
  const cards = useMemo(() => (year ? saalCards(year, settings.units) : []), [year, settings.units])

  if (!base || !win || !year)
    return (
      <main className={styles.story} aria-label="Saal bhar ka ishq" aria-busy="true">
        <h1 className="visually-hidden">Saal bhar ka ishq</h1>
        <div className={styles.loading}>
          <span className={styles.loadingHeart} aria-hidden="true" />
          <p className={styles.loadingText}>Saal bhar ki yaadein samet rahe hain…</p>
        </div>
      </main>
    )

  if (!enoughHistory(base.firstAt, now) || year.totals.workouts === 0)
    return (
      <Teaser
        weeks={weeksSoFar(base.firstAt, now)}
        started={base.firstAt !== null}
        lapsed={enoughHistory(base.firstAt, now)}
      />
    )

  return (
    <Story
      key={win.key}
      cards={cards}
      win={win}
      windows={windows}
      onPick={setPicked}
      fileName={(c) => saalFileName(year, c)}
    />
  )
}

function Teaser({ weeks, started, lapsed }: { weeks: number; started: boolean; lapsed: boolean }) {
  const shown = Math.min(weeks, MIN_WEEKS)
  return (
    <main className={styles.story} aria-label="Saal bhar ka ishq">
      <TopBar count={1} index={0} onClose={close} />
      <div className={styles.teaser}>
        <h1 className={styles.kicker}>Saal bhar ka ishq</h1>
        <div className={styles.teaserArt} aria-hidden="true">
          <SaalHero
            hero={{ kind: 'heart' }}
            words={lapsed ? '♡' : `${String(shown)}/${String(MIN_WEEKS)}`}
          />
        </div>
        <p className={styles.teaserTitle}>
          {lapsed ? 'Is saal ka panna abhi khaali hai' : 'Abhi kahaani shuru hui hai'}
        </p>
        <p className={styles.line}>
          {lapsed
            ? 'Pichle 365 din mein koi date nahi. Ek date, aur kahaani phir se shuru.'
            : started
              ? `${String(shown)} ${shown === 1 ? 'hafta' : 'hafte'} ho gaye. ${String(MIN_WEEKS)} hafte poore hone do, phir saal bhar ki kahaani yahan sajegi.`
              : 'Pehli date ke baad yahan tumhari saal bhar ki kahaani likhi jaayegi.'}
        </p>
        {lapsed ? null : (
          <div className={styles.teaserTrack} aria-hidden="true">
            <span style={{ transform: `scaleX(${String(shown / MIN_WEEKS)})` }} />
          </div>
        )}
        <Button size="lg" block variant="secondary" onClick={close}>
          Wapas chalo
        </Button>
      </div>
    </main>
  )
}

function TopBar({
  count,
  index,
  onClose,
  onShare,
  sharing = false,
}: {
  count: number
  index: number
  onClose: () => void
  onShare?: () => void
  sharing?: boolean
}) {
  return (
    <div className={styles.top}>
      <ol className={styles.segments} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} data-state={i < index ? 'past' : i === index ? 'now' : 'next'}>
            <span key={i === index ? `now-${String(index)}` : 'x'} />
          </li>
        ))}
      </ol>
      <div className={styles.topRow}>
        <p className={styles.brand} aria-hidden="true">
          FitAashiq
        </p>
        <div className={styles.topActions}>
          {onShare ? (
            <button
              type="button"
              className={styles.iconButton}
              onClick={onShare}
              aria-disabled={sharing || undefined}
              aria-label="Yeh card share karo"
            >
              <Icon name="upload" size={22} />
            </button>
          ) : null}
          <button
            type="button"
            className={styles.iconButton}
            onClick={onClose}
            aria-label="Band karo"
          >
            <Icon name="close" size={22} />
          </button>
        </div>
      </div>
    </div>
  )
}

/** A number that counts up when its card arrives; the final value under reduced motion. */
function Counter({
  value,
  show,
  run,
}: {
  value: number
  show: (n: number) => string
  run: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (!run || value <= 0) {
      el.textContent = show(value)
      return
    }
    el.textContent = show(0)
    let frame = 0
    let start: number | null = null
    const step = (t: number) => {
      start ??= t
      const k = Math.min(1, (t - start) / 1000)
      const eased = 1 - (1 - k) ** 3
      el.textContent = show(k < 1 ? value * eased : value)
      if (k < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      el.textContent = show(value)
    }
  }, [value, show, run])
  return <span ref={ref} />
}

class ChunkGone extends Error {}

/** Cards lit in gold rather than pink: totals, records and the recap. */
const GOLD: ReadonlySet<SaalCard['id']> = new Set(['kg', 'records', 'recap'])

function Story({
  cards,
  win,
  windows,
  onPick,
  fileName,
}: {
  cards: SaalCard[]
  win: WrappedWindow
  windows: WrappedWindow[]
  onPick: (key: string) => void
  fileName: (c: SaalCard) => string
}) {
  const reduced = useReducedMotion()
  const toast = useToast()
  const [index, setIndex] = useState(0)
  const count = cards.length
  const card = cards[Math.min(index, count - 1)]
  // Nothing is announced until the person moves: the first card is the page itself.
  const [moved, setMoved] = useState(false)
  const go = useCallback(
    (d: number) => {
      setMoved(true)
      setIndex((i) => Math.max(0, Math.min(count - 1, i + d)))
    },
    [count],
  )

  // Seen once: Progress stops saying "Naya" for this edition.
  useEffect(() => {
    markSaalSeen(saalEdition(windows))
  }, [windows])

  // Keyboard: the arrows move between cards (not while a sheet is open over the story).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [go])

  // Swipe: a horizontal drag of 48 px moves a card; the tap that ends a swipe does nothing else.
  const drag = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(0)
  const onPointerDown = (e: ReactPointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: ReactPointerEvent) => {
    const from = drag.current
    drag.current = null
    if (!from) return
    const dx = e.clientX - from.x
    const dy = e.clientY - from.y
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swiped.current = performance.now()
      go(dx < 0 ? 1 : -1)
    }
  }

  // Share: the card sheet and its drawing code load on the first tap (ADR-029).
  const [sheet, setSheet] = useState<{
    Sheet: ComponentType<SaalCardSheetProps>
    i: number
  } | null>(null)
  const [opening, setOpening] = useState(false)
  async function share() {
    if (opening) return
    setOpening(true)
    try {
      const mod = await import('../../../ui/share/SaalCardSheet.tsx').catch((err: unknown) => {
        throw new ChunkGone(reasonOf(err))
      })
      setSheet({ Sheet: mod.SaalCardSheet, i: index })
    } catch (err) {
      if (err instanceof ChunkGone) toast(await cardGone('Saal ka card'), 'plain')
      else toast(`Card nahi khula (${reasonOf(err)}). Dobara try karo.`, 'plain')
    } finally {
      setOpening(false)
    }
  }
  const sheetCard = sheet ? cards[sheet.i] : undefined
  const sheetInput = useMemo(
    () =>
      sheet && sheetCard
        ? {
            card: sheetCard,
            index: sheet.i,
            count,
            edition: win.kind === 'year' ? win.label : '365 DIN',
          }
        : null,
    [sheet, sheetCard, count, win],
  )

  if (!card) return null
  const last = index === count - 1
  const SheetView = sheet?.Sheet
  return (
    <main
      className={styles.story}
      aria-label="Saal bhar ka ishq"
      aria-roledescription="story"
      data-first={index === 0 || undefined}
      data-last={last || undefined}
      data-tone={GOLD.has(card.id) ? 'gold' : undefined}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null
      }}
      onClickCapture={(e) => {
        // The click that ends a swipe is not also a tap on a card's edge.
        if (performance.now() - swiped.current < 500) {
          e.stopPropagation()
          e.preventDefault()
        }
      }}
    >
      <h1 className="visually-hidden">Saal bhar ka ishq</h1>
      {/* One live region for the whole story: each new card is read out as it arrives. */}
      <p className="visually-hidden" aria-live="polite">
        {moved ? `Card ${String(index + 1)} of ${String(count)}. ${card.speech}` : ''}
      </p>
      <TopBar
        count={count}
        index={index}
        onClose={close}
        onShare={() => {
          void share()
        }}
        sharing={opening}
      />
      {index === 0 && windows.length > 1 ? (
        <div className={styles.pick}>
          <Segmented<string>
            label="Kaunsa saal?"
            value={win.key}
            onChange={onPick}
            options={windows.map((w) => ({ value: w.key, label: w.label }))}
          />
        </div>
      ) : null}
      <section
        key={`${win.key}-${card.id}`}
        className={styles.card}
        data-card={card.id}
        aria-roledescription="card"
        aria-label={`Card ${String(index + 1)} of ${String(count)}`}
      >
        <p className="visually-hidden">{card.speech}</p>
        <p className={styles.kicker} aria-hidden="true">
          {card.kicker}
        </p>
        <div className={styles.hero} data-kind={card.hero.kind}>
          <SaalHero hero={card.hero} words={win.kind === 'year' ? win.label : '365'} />
        </div>
        <div className={styles.words} aria-hidden="true">
          {card.title !== null ? <p className={styles.title}>{card.title}</p> : null}
          {card.value !== null ? (
            <p className={styles.value}>
              <span className={`${styles.number} num`}>
                <Counter value={card.value} show={card.show} run={!reduced} />
              </span>
              {card.unit ? <span className={styles.unit}> {card.unit}</span> : null}
            </p>
          ) : null}
          <p className={styles.line}>{card.line}</p>
          {card.note !== null ? <p className={styles.note}>{card.note}</p> : null}
        </div>
      </section>

      {/* Tap the left third to go back, the rest to go on, as in every story. */}
      <button
        type="button"
        className={styles.prev}
        onClick={() => {
          go(-1)
        }}
        aria-label="Pichla card"
        aria-disabled={index === 0 || undefined}
      />
      <button
        type="button"
        className={styles.next}
        onClick={() => {
          go(1)
        }}
        aria-label="Agla card"
        aria-disabled={last || undefined}
      />

      {index === 0 ? (
        <p className={styles.hint} aria-hidden="true">
          Tap karo ya swipe karo <Icon name="next" size={14} />
        </p>
      ) : null}
      {last ? (
        <div className={styles.end}>
          <Button
            size="lg"
            block
            onClick={() => {
              void share()
            }}
          >
            <Icon name="upload" />
            Yeh card share karo
          </Button>
          <Button
            size="lg"
            block
            variant="secondary"
            onClick={() => {
              setIndex(0)
            }}
          >
            Shuru se dekho
          </Button>
        </div>
      ) : null}

      {SheetView && sheetInput && sheetCard ? (
        <SheetView
          input={sheetInput}
          fileName={fileName(sheetCard)}
          onClose={() => {
            setSheet(null)
          }}
        />
      ) : null}
    </main>
  )
}
