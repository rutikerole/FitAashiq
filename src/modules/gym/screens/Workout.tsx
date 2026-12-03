import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { gentleFor, useCopyLine, useCopyPicker } from '../../../app/useCopy.ts'
import { beatSecond } from '../../../core/breath.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import { exercise } from '../../../core/engine/candidates.ts'
import { perHand, weightUnit, type Said } from '../../../core/perHand.ts'
import { prText } from '../components/workout/prText.ts'
import { contextFrom, equipmentFor, type EngineContext } from '../../../core/engine/context.ts'
import { explainTarget } from '../../../core/engine/explain.ts'
import { LIMITS, loadStep } from '../../../core/engine/progression.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { afterSet, supersetTag } from '../../../core/engine/superset.ts'
import { platesPerSide, warmups } from '../../../core/plates.ts'
import {
  compareSet,
  gainText,
  ghostSet,
  hintParts,
  liveHint,
  type Ghost,
  type GhostSet,
} from '../../../core/stats/ghost.ts'
import type { PR } from '../../../core/stats/pr.ts'
import { EFFORT_RIR, type Effort, type ExerciseDef, type SetLog } from '../../../core/types.ts'
import {
  fromDisplayWeight,
  weightFromInput,
  toDisplayWeight,
  type Units,
} from '../../../core/units.ts'
import { voiceLine } from '../../../core/voice.ts'
import { db, type SessionItem, type SessionRow } from '../../../db/db.ts'
import {
  addExtraSet,
  deleteSet,
  discardSession,
  finishSession,
  effortKey,
  effortOf,
  exerciseHistory,
  finishErrorText,
  logSet,
  PlanUpdateError,
  setEffort,
  setRest,
  startRest,
  setSlotExercise,
  swapInSession,
  updateSet,
  updateSettings,
} from '../../../db/repo.ts'
import { haptic } from '../../../platform/haptics.ts'
import { readLocal, writeLocal } from '../../../platform/localState.ts'
import { prefersReducedMotion } from '../../../platform/motion.ts'
import { primeSpeech, speak, stopSpeech } from '../../../platform/speech.ts'
import { requestPersistence } from '../../../platform/storage.ts'
import { createTapGuard } from '../../../platform/tapGuard.ts'
import { chime } from '../../../platform/sound.ts'
import { useWakeLock } from '../../../platform/wakeLock.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Stepper } from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Keypad } from '../../../ui/components/Keypad.tsx'
import { LoveLine } from '../../../ui/components/Layout.tsx'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { AlternativesSheet } from '../components/AlternativesSheet.tsx'
import { ExerciseSheet } from '../components/ExerciseSheet.tsx'
import { PRCelebration } from '../components/PRCelebration.tsx'
import { Barbell } from '../components/workout/Barbell.tsx'
import { HeartBurst, NayaTu } from '../components/workout/Bursts.tsx'
import { GhostGlyph, GhostLine, type GhostView } from '../components/workout/Ghost.tsx'
import { forgetRestOpen, READY_MS, REST_OPEN_KEY } from '../components/workout/rest.ts'
import { Saans } from '../components/workout/Saans.tsx'
import { formatClock, useNow } from '../hooks.ts'
import { rxLabel } from '../labels.ts'
import styles from './Workout.module.css'

interface Values {
  kg: number | null
  value: number
}

/** Taps on the logger's main buttons this soon after one that counted are a double tap. */
export const DOUBLE_TAP_MS = 350
/** How long "Naya tu jeeta" stays above the set panel. */
export const NAYA_TU_MS = 2600
/** A rest that ended longer ago than this (phone asleep) is not announced out loud any more. */
export const VOICE_STALE_MS = 5000
/** With the chime on, the voice coach waits this long so it doesn't talk over it. */
const VOICE_AFTER_CHIME_MS = 500
/** How long the hearts from "Set done" fly (longest heart: delay + flight, with room to spare). */
const HEARTS_MS = 1400
/** A set logged this recently stamps in (its row animates once). */
const STAMP_MS = 1600
/**
 * After a set the logger stays open this long (the hearts, the row's stamp, the ghost's verdict),
 * then the rest takes the screen: the logger folds into one "Agla" row (ADR-028).
 */
export const REST_SETTLE_MS = 2000
/**
 * The dock never changes shape by itself under a thumb that is using it (ADR-028 §7): an automatic
 * fold or open (the last 10 s, the rest running out or ended by −15) waits until the rest has been
 * left untouched this long. A tapping rhythm (−15, −15, −15…) outlasts any double-tap guard.
 */
export const REST_HOLD_MS = 2000
/**
 * A layout the person did not cause (the logger folding or opening by itself) ignores taps for
 * longer than a double tap: a finger already on its way to −15 or the row must not land on the
 * steppers, the keypad or "Set done" that just took their place (device pass 83). Which kind a
 * change is depends on what triggered it, never on how close a touch was (ADR-028 §7).
 */
export const AUTO_SHIFT_MS = 900

const EFFORTS: { value: Effort; label: string }[] = [
  { value: 'easy', label: 'Aasaan' },
  { value: 'right', label: 'Sahi tha' },
  { value: 'hard', label: 'Mushkil' },
  { value: 'fail', label: 'Fail hua' },
]

/** A sensible first weight when there is no history: start light and calibrate (RESEARCH §A.4). */
function starterKg(e: ExerciseDef, units: Units): number | null {
  if (e.load === 'reps') return null
  const lb = (x: number) => fromDisplayWeight(x, 'imperial')
  const metric = units === 'metric'
  if (e.equipment.includes('barbell')) return metric ? 20 : lb(45)
  if (e.equipment.includes('kettlebell')) return metric ? 8 : lb(20)
  if (e.equipment.includes('dumbbell')) return metric ? 5 : lb(10)
  if (e.equipment.includes('cable') || e.equipment.includes('machine')) return metric ? 10 : lb(20)
  return null
}

/** What "Set done" logs for these values: the ghost race compares exactly this. */
function setValues(e: ExerciseDef, v: Values): GhostSet {
  if (e.load === 'time') return { kg: v.kg, reps: null, sec: Math.round(v.value) }
  return {
    kg: e.load === 'weight' ? v.kg : v.kg && v.kg > 0 ? v.kg : null,
    reps: Math.round(v.value),
    sec: null,
  }
}

/** The weight's unit where it is entered: a dumbbell pair is logged per dumbbell ("kg/haath",
 * read "kg per hand"), the same rule and words as every other surface (perHand, ADR-030). */
const unitOf = (e: Parameters<typeof perHand>[0], units: Units) => weightUnit(units, perHand(e))

export function Workout({ session }: { session: SessionRow }) {
  const { plan, profile, settings } = useApp()
  const units = settings.units
  const toast = useToast()
  const pick = useCopyPicker()
  // Undefined until the logged sets have loaded: until then the logger can't know which set is
  // next (after a reload the first render would point at the first exercise), so it shows none.
  const loadedSets = useLiveQuery(
    () => db.sets.where('sessionId').equals(session.id).toArray(),
    [session.id],
  )
  const setsLoaded = loadedSets !== undefined
  const sets = useMemo(() => loadedSets ?? [], [loadedSets])
  const [focus, setFocus] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<string, Values>>({})
  const [pad, setPad] = useState<null | 'kg' | 'value'>(null)
  const [sheet, setSheet] = useState<
    | null
    | { kind: 'info' | 'swap' | 'why'; slotId: string }
    | { kind: 'edit'; set: SetLog }
    | { kind: 'finish' }
  >(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const finishing = useRef(false)
  const [celebration, setCelebration] = useState<null | {
    value: Said
    delta: Said | null
    name: string
    line: string | null
  }>(null)
  const [restTotalState, setRestTotal] = useState<number | null>(null)
  const prCount = useRef(0)
  const celebrated = useRef(new Set<string>())
  // Purana Tu vs Naya Tu (ADR-028): each exercise's last finished, non-deload session, the same
  // one its target was built from. Read once per exercise list: nothing else finishes a session
  // while this one runs. A deload week is light on purpose, so it races nobody.
  const ghostIds = [...new Set(session.items.map((i) => i.exerciseId))].sort().join(' ')
  const [ghosts, setGhosts] = useState<ReadonlyMap<string, Ghost | null>>(new Map())
  // The read in flight, so a set logged before it lands can still race (see logOne).
  const ghostRead = useRef<Promise<ReadonlyMap<string, Ghost | null>> | null>(null)
  useEffect(() => {
    let alive = true
    const ids = ghostIds.split(' ').filter((id) => id !== '')
    const read = Promise.all(
      ids.map(async (id) => [id, (await exerciseHistory(id, 1))[0] ?? null] as const),
    )
      .then((rows) => new Map(rows))
      // The race is an extra: if history can't be read the logger works exactly as before.
      .catch(() => new Map<string, Ghost | null>())
    ghostRead.current = read
    void read.then((map) => {
      if (alive) setGhosts(map)
    })
    return () => {
      alive = false
    }
  }, [ghostIds])
  const ghostOf = (exerciseId: string): Ghost | null =>
    session.deload ? null : (ghosts.get(exerciseId) ?? null)
  const noEstimate = (profile?.age ?? 18) < 18 // no estimated 1RMs for under-18s (ADR-010)
  const gentle = gentleFor(profile)
  // The moments around a logged set: hearts from the button, "Naya tu jeeta", the rest's line.
  // Each counted "Set done" tap: its number and when. The hearts belong to that moment only, never
  // to a logger that mounts again later (opening after a calm rest must not replay them).
  const [burst, setBurst] = useState({ n: 0, at: 0 })
  // `above`: the logger moved on to another exercise (a superset's partner, the next exercise), so
  // the pill sits above the dock instead of on "Set done": it must never hide which exercise that
  // button now logs (device pass 83).
  const [nayaTu, setNayaTu] = useState<{ key: string; gain: string; above: boolean } | null>(null)
  const [restNote, setRestNote] = useState<{
    setId: string
    outcome: 'beat' | 'under'
    text: string
  } | null>(null)
  const [mountedAt] = useState(() => Date.now())
  useEffect(() => {
    if (!nayaTu) return
    const t = setTimeout(() => {
      setNayaTu(null)
    }, NAYA_TU_MS)
    return () => {
      clearTimeout(t)
    }
  }, [nayaTu])
  useWakeLock(true)
  const resting = session.restEndsAt !== null
  const now = useNow(resting ? 250 : 1000)
  const startLine = useCopyLine(sets.length === 0 ? 'workout_start' : null)
  const restLine = useCopyLine(
    resting ? 'rest_timer' : null,
    { gentle: session.deload }, // "ek rep zyada" is not a deload's job
    String(session.restEndsAt ?? ''),
  )

  // The last 3 seconds beat like a heart (a buzz each); at zero, buzz and chime once, and the
  // voice coach (if on) says the next set. Then count overtime.
  const chimedFor = useRef<number | null>(null)
  const beatFor = useRef<string | null>(null)
  const remaining = session.restEndsAt === null ? 0 : session.restEndsAt - now

  // Sets belong to the slot AND the exercise: after a mid-exercise swap, earlier sets stay with
  // the exercise they were done on (never relabelled, never used to prefill the new one).
  const work = (item: Pick<SessionItem, 'slotId' | 'exerciseId'>) =>
    sets
      .filter(
        (s) => s.slotId === item.slotId && s.exerciseId === item.exerciseId && s.kind === 'work',
      )
      .sort((a, b) => a.order - b.order)
  const bySlot = (slotId: string) => session.items.find((i) => i.slotId === slotId)
  const planned = (item: SessionItem) => Math.max(1, item.prescription.sets + item.extraSets)
  /** The superset flow after a set on `slotId` (ADR-025); `doneNow` counts a set being logged. */
  const flowAfter = (slotId: string, doneNow?: number) =>
    afterSet(
      session.items.map((i) => ({
        slotId: i.slotId,
        ...(i.superset === undefined ? {} : { superset: i.superset }),
        restSec: i.prescription.restSec,
        done: i.slotId === slotId && doneNow !== undefined ? doneNow : work(i).length,
        planned: planned(i),
      })),
      slotId,
    )
  const firstOpen = session.items.find((i) => work(i).length < planned(i))
  const lastWork = sets
    .filter((s) => s.kind === 'work')
    .reduce<SetLog | undefined>((a, b) => (!a || b.doneAt > a.doneAt ? b : a), undefined)
  // Rebuilt from the data, so a reload mid-superset still goes to A2 (focus state is lost then).
  const resumed = lastWork && bySlot(lastWork.slotId) ? flowAfter(lastWork.slotId) : null
  const isOpen = (i: SessionItem) => work(i).length < planned(i)
  // Focus is in-memory and lost on reload, so the fallbacks rebuild it from the data: the
  // superset's next, then the exercise last worked on (if it still has sets), then the first open.
  const current =
    session.items.find((i) => i.slotId === focus && isOpen(i)) ??
    session.items.find((i) => i.slotId === resumed?.next && isOpen(i)) ??
    session.items.find((i) => i.slotId === lastWork?.slotId && isOpen(i)) ??
    firstOpen
  const loggedCount = sets.filter((s) => s.kind === 'work').length
  // The rest's race line ("Naya tu jeeta…", "Aaj ka din alag hai…") speaks to the last set as it
  // is now: if that set is edited and no longer beats (or trails) its ghost, the usual line returns.
  const raceNote = (() => {
    if (!restNote || !lastWork || restNote.setId !== lastWork.id) return null
    // Its place in the race: among this exercise's sets in its slot (as each row is raced).
    const place = work({ slotId: lastWork.slotId, exerciseId: lastWork.exerciseId }).findIndex(
      (x) => x.id === lastWork.id,
    )
    const rival = ghostSet(ghostOf(lastWork.exerciseId), place)
    const outcome = rival
      ? compareSet(lastWork, rival, exercise(lastWork.exerciseId).load, { noEstimate })
      : null
    return outcome === restNote.outcome ? restNote.text : null
  })()
  // The rest line is scoped by a small kicker to the set it follows ("Set 1 · 7 vs 8 reps"), so
  // a verdict on that set never reads as one on the set about to be lifted.
  const restKicker = (() => {
    if (!lastWork) return null
    const e = exercise(lastWork.exerciseId)
    const place = work({ slotId: lastWork.slotId, exerciseId: lastWork.exerciseId }).findIndex(
      (x) => x.id === lastWork.id,
    )
    const rival = raceNote ? ghostSet(ghostOf(lastWork.exerciseId), place) : null
    return rival
      ? `Set ${String(place + 1)} · ${versus(lastWork, rival, e, units)}`
      : `Set ${String(place + 1)} ho gaya · ${setText(lastWork, e, units)}`
  })()
  // A repeated message ("Rest 90 seconds." twice) must still be read out: alternate a trailing
  // no-break space so the live region's text really changes.
  const [announce, setAnnounce] = useState({ text: '', n: 0 })
  const say = (text: string) => {
    setAnnounce((a) => ({ text, n: a.n + 1 }))
  }

  // Keep the card being logged in view: in a superset the focus moves between two cards on
  // every set, and the set panel covers the bottom of the list. Not on a fresh start.
  const cardRefs = useRef(new Map<string, HTMLElement>())
  const currentSlot = current?.slotId
  const hasLogged = loggedCount > 0
  useEffect(() => {
    if (!currentSlot || !hasLogged) return
    cardRefs.current.get(currentSlot)?.scrollIntoView({
      block: 'start',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }, [currentSlot, hasLogged])

  // "Aakhri set" hype lines belong before the last set, once per exercise. They sit in the set
  // panel, next to what is about to be lifted: a toast would cover the card just scrolled to.
  const lastAnnounced = useRef(new Set<string>())
  const [lastLine, setLastLine] = useState<{ slotId: string; text: string } | null>(null)
  const onLastSet = current
    ? planned(current) > 1 && work(current).length + 1 === planned(current)
    : false
  useEffect(() => {
    if (!current || !onLastSet || lastAnnounced.current.has(current.slotId)) return
    const slotId = current.slotId
    lastAnnounced.current.add(slotId)
    // A deload keeps reps in reserve on purpose: no "sab kuch de do" (profile modes are covered
    // by the copy picker itself).
    void pick('last_set', {
      exercise: exercise(current.exerciseId).name,
      gentle: session.deload,
    }).then((text) => {
      if (text) setLastLine({ slotId, text })
    })
    // Fire when the panel reaches an exercise's last set; pick/toast identity is irrelevant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSlot, onLastSet])
  // After a reload the ring's full length comes from the prescription (a pair rests the longer
  // of its two rests), not a 90 s guess.
  const lastItem =
    sets.length > 0
      ? bySlot(sets.reduce((a, b) => (b.doneAt > a.doneAt ? b : a)).slotId)
      : undefined
  const restTotal =
    restTotalState ??
    (resumed && resumed.restSec > 0 ? resumed.restSec : undefined) ??
    (lastItem ?? current)?.prescription.restSec ??
    90
  const restTotalMs = restTotalState ?? restTotal * 1000
  // The breath is anchored to when this rest began (the set that started it), so a reload or a
  // ±15 keeps its rhythm.
  const restStart =
    lastWork?.doneAt ?? (session.restEndsAt === null ? now : session.restEndsAt - restTotalMs)

  const ctx: EngineContext | null = profile
    ? session.atHome
      ? {
          ...contextFrom(profile),
          base: session.atHome,
          equipment: equipmentFor(session.atHome, session.atHomeExtras ?? profile.extras),
        }
      : contextFrom(profile)
    : null

  const valuesFor = useCallback(
    (item: SessionItem): Values => {
      const done = sets
        .filter(
          (s) => s.slotId === item.slotId && s.exerciseId === item.exerciseId && s.kind === 'work',
        )
        .sort((a, b) => a.order - b.order)
      const lastSet = done[done.length - 1]
      const e = exercise(item.exerciseId)
      const fromLast = lastSet ? (e.load === 'time' ? lastSet.sec : lastSet.reps) : null
      return (
        draft[item.slotId] ?? {
          kg: lastSet?.kg ?? item.target.kg ?? starterKg(e, units),
          value: fromLast ?? item.target.value,
        }
      )
    },
    [draft, sets, units],
  )

  // What the voice coach says when this rest ends: the set the panel will show (ADR-028).
  const nextVoice = (() => {
    if (settings.voice !== true || !current) return null
    const e = exercise(current.exerciseId)
    const v = setValues(e, valuesFor(current))
    return voiceLine({
      name: profile?.nickname ?? '',
      exercise: e.name,
      setNo: work(current).length + 1,
      weight: v.kg === null ? null : toDisplayWeight(v.kg, units),
      value: (e.load === 'time' ? v.sec : v.reps) ?? 0,
      load: e.load,
      units,
      perSide: e.unilateral,
      perHand: perHand(e),
    })
  })()
  const soundOn = settings.sound
  useEffect(() => {
    const ends = session.restEndsAt
    if (ends === null) return
    const second = beatSecond(remaining)
    const beat = `${String(ends)}:${String(second)}`
    if (second !== null && beatFor.current !== beat) {
      beatFor.current = beat
      haptic('timer')
    }
    if (remaining <= 0 && chimedFor.current !== ends) {
      chimedFor.current = ends
      haptic('timer')
      chime()
      // Not for a rest that ended while the phone slept: "Chalo" minutes late is noise.
      if (nextVoice !== null && remaining > -VOICE_STALE_MS) {
        // After the chime's two notes, not over them.
        speak(nextVoice, soundOn ? VOICE_AFTER_CHIME_MS : 0)
      }
    }
  }, [remaining, session.restEndsAt, nextVoice, soundOn])
  // Leaving the workout (Finish, discard, a tab, Back) silences the coach: a line still waiting
  // for the chime to end is dropped, and one being said is cut off.
  useEffect(
    () => () => {
      stopSpeech()
    },
    [],
  )

  // Double taps: a second tap from the same screen state (same slot, same `sets` snapshot)
  // logs nothing. A tap made after the screen moved on (in a superset the panel switches to A2
  // the moment A1's set is written) is queued behind the first write, never dropped.
  const lastTap = useRef<{ slotId: string; sets: SetLog[] } | null>(null)
  /** Counts the user's own exercise picks (tapping a card's set). */
  const userPicks = useRef(0)
  const writes = useRef<Promise<void>>(Promise.resolve())
  // On a real (slow) phone the screen updates 25–40 ms after a tap while a double tap's second
  // touch lands 44–102 ms after the first, so the screen-state check alone misses it. No real
  // set follows another within DOUBLE_TAP_MS (Android itself calls < 300 ms a double tap), so
  // the logger's main buttons ignore taps for that long, and say so (aria-disabled, dimmed).
  const [cooling, setCooling] = useState(false)
  // Keyboard focus must never fall to <body> when the focused control disappears (the last
  // set's "Set done", an answered effort question): it moves to the dock's first control.
  const dock = useRef<HTMLDivElement>(null)
  const focusDock = () => {
    const el = dock.current
    // A waiting rating question first (it is what comes next), then the primary action.
    ;(
      el?.querySelector<HTMLElement>('[role="group"][aria-label^="How hard was"] button') ??
      el?.querySelector<HTMLElement>('[data-primary]:not([disabled])') ??
      el?.querySelector<HTMLElement>('button:not([disabled])') ??
      el
    )?.focus()
  }
  // Whenever focus was inside the set panel and its control then disappeared (the last set,
  // an answered question, a rest that ended or was skipped), it lands on <body>: bring it back.
  // Checked after every render, which is when such controls unmount.
  // The control that last had focus, recorded as focus moves (so one focused and activated
  // between two renders still counts). After every render: if focus is on <body> because that
  // control was in the set panel and has been REMOVED, focus returns to the panel. If the
  // control is still on the page, the user moved away on purpose and focus stays where it is.
  const lastFocused = useRef<{ el: Element; inDock: boolean } | null>(null)
  const [guard] = useState(() => createTapGuard(DOUBLE_TAP_MS))
  const cool = (forMs?: number) => {
    setCooling(true)
    guard.arm(() => {
      setCooling(false)
    }, forMs)
  }

  // The calm rest (ADR-028): once a rest has settled, the logger folds into one "Agla" row and the
  // breathing ring has the screen. It opens again on a tap on that row, by itself for the last
  // READY_MS of the rest, and when the rest ends or is skipped. A rest the logger was opened for
  // (a tap on the row, a step, the keypad, a picked set, ±15 before it folds, or the last 10 s)
  // stays open, even after a +15: it never folds away under someone using it.
  // Kept per device (`fa:rest-open`, "<session id>:<rest start>"), so a reload mid-rest keeps a
  // logger the person opened; the rest's start is the set's own time, so it matches only that rest.
  const [openFor, setOpenFor] = useState<number | null>(() => {
    const kept = readLocal(REST_OPEN_KEY) ?? ''
    const at = Number(kept.slice(session.id.length + 1))
    return kept.startsWith(`${session.id}:`) && Number.isFinite(at) && at > 0 ? at : null
  })
  useEffect(() => {
    if (openFor !== null) writeLocal(REST_OPEN_KEY, `${session.id}:${String(openFor)}`)
  }, [openFor, session.id])
  // When the rest (its ring, −15, +15, Skip) was last touched, by finger or key, counted even when
  // the tap itself was ignored (the double-tap guard). While it is this recent the person is using
  // the dock, and nothing may move under them on its own.
  const [restTouchedAt, setRestTouchedAt] = useState(-Infinity)
  // `now` ticks every 250 ms while resting; a touch newer than it reads as held, as it should.
  const held = resting && now - restTouchedAt < REST_HOLD_MS
  const settledCalm =
    resting &&
    setsLoaded &&
    current !== undefined &&
    openFor !== restStart &&
    now - restStart >= REST_SETTLE_MS &&
    remaining > READY_MS
  // What the person does to the dock (a tap on the row, a step, the keypad, a picked set, Skip,
  // "Set done") marks the commit it causes as theirs, just before its state change. The layout
  // effect below reads the mark for that commit and clears it, so a fold or open nobody marked
  // (the fold at 2 s, the open at 10 s left or when the rest runs out) is automatic.
  const byPerson = useRef(false)
  const keepOpen = () => {
    byPerson.current = true
    if (resting) setOpenFor(restStart)
  }
  // Deleting the set a rest began from moves the rest's anchor to the set before it. A logger the
  // person had open stays open across that (pass 88): the delete is theirs, and the render that
  // sees the new anchor carries `openFor` over, so the dock never folds under them.
  // The anchor of the rest that was open when the person deleted a set (null: none pending).
  const [carryFrom, setCarryFrom] = useState<number | null>(null)
  if (
    carryFrom !== null &&
    resting &&
    setsLoaded &&
    openFor === carryFrom &&
    restStart !== carryFrom
  ) {
    setCarryFrom(null)
    setOpenFor(restStart)
  }
  // Latched during render (React's "adjust state while rendering"), not in an effect. The last
  // 10 s open the logger by themselves ("Taiyaar?"), but only once the rest controls have been
  // left alone for REST_HOLD_MS: a thumb mashing −15 across 10 s must not find the logger's
  // steppers, the keypad or "Set done" where −15 or the row just was (device pass 83).
  if (resting && remaining <= READY_MS && !held && openFor !== restStart) setOpenFor(restStart)
  // What the dock shows. What the person did changes it at once: a tap on the row (or a step, the
  // keypad, a picked set) opens it for this rest, and Skip or a new set ends the rest. Anything
  // automatic (the fold at 2 s, the open at 10 s or at zero) waits until the rest is untouched.
  const [calm, setCalm] = useState(settledCalm)
  const caused = !resting || !setsLoaded || current === undefined || openFor === restStart
  if (calm !== settledCalm && (caused || !held)) setCalm(settledCalm)
  const folded = calm
  // The dock changes shape under the thumb when it folds or opens. Taps on its buttons are ignored
  // for a moment (the same guard as after "Set done"), and so are ± steps, which otherwise stay
  // live: a tap meant for +15 must not land as a step on the logger that just opened. The steps
  // say so while they wait (aria-disabled, dimmed), so an ignored step is never silent.
  const [shiftGuard] = useState(() => createTapGuard(DOUBLE_TAP_MS))
  const [shifting, setShifting] = useState(false)
  const wasFolded = useRef(folded)
  // When the logger opens from the row, focus goes to the logger itself (not to "Set done").
  const focusLogger = useRef(false)
  useLayoutEffect(() => {
    if (wasFolded.current === folded) return
    wasFolded.current = folded
    const forMs = byPerson.current ? DOUBLE_TAP_MS : AUTO_SHIFT_MS
    if (!folded) focusLogger.current = true
    cool(forMs)
    setShifting(true)
    shiftGuard.arm(() => {
      setShifting(false)
    }, forMs)
    // cool() and the guards are stable for this screen's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folded])
  // After every commit (and after the effect above has read it): the person's mark belongs to the
  // commit their action caused, never to a later automatic change.
  useLayoutEffect(() => {
    byPerson.current = false
  })
  useEffect(() => {
    const onIn = (ev: FocusEvent) => {
      if (ev.target instanceof Element)
        lastFocused.current = { el: ev.target, inDock: dock.current?.contains(ev.target) ?? false }
    }
    // A blur to <body> fires no focusin: forget the control if it is still on the page (the
    // person left it). If it was removed instead, the layout effect below has already run.
    const onOut = (ev: FocusEvent) => {
      const left = ev.target
      queueMicrotask(() => {
        if (left instanceof Element && left.isConnected && lastFocused.current?.el === left)
          lastFocused.current = null
      })
    }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])
  // A layout effect: it runs in the same task as the DOM change, so nothing else (the route's
  // heading focus) can see focus on <body> in between and take it.
  useLayoutEffect(() => {
    const active = document.activeElement
    const last = lastFocused.current
    const toLogger = focusLogger.current
    focusLogger.current = false
    if ((active === null || active === document.body) && last?.inDock && !last.el.isConnected) {
      const logger = toLogger ? dock.current?.querySelector<HTMLElement>('[data-logger]') : null
      if (logger) logger.focus()
      else focusDock()
    }
  })
  const isCooling = () => guard.active()
  function onSetDone() {
    const item = current
    if (!item || !setsLoaded || isCooling()) return
    if (lastTap.current?.slotId === item.slotId && lastTap.current.sets === sets) return
    lastTap.current = { slotId: item.slotId, sets }
    setCarryFrom(null) // a new set starts a new rest: nothing to carry from an earlier delete
    const picks = userPicks.current
    byPerson.current = true
    cool()
    // Only a tap that counts gets the hearts: a ghost tap returned above.
    setBurst((b) => ({ n: b.n + 1, at: Date.now() }))
    if (settings.voice === true) primeSpeech() // iOS speaks later only if a tap started it
    writes.current = writes.current
      .then(() => logOne(item, picks))
      .catch((err: unknown) => {
        lastTap.current = null // let the retry through
        toast(
          `Set save nahi hua (${err instanceof Error ? err.message : String(err)}). Dobara try karo.`,
          'plain',
        )
      })
  }

  async function logOne(item: SessionItem, picksAtTap: number) {
    const e = exercise(item.exerciseId)
    const values = { ...setValues(e, valuesFor(item)), rir: null }
    // The ghost is read at tap time, like the values: what the panel showed is what is raced.
    // A tap before last time's numbers have loaded waits for them (after saving), so the pill
    // and the announcement agree with the row's "Naya tu" tag, which appears once they land.
    const ghostNow =
      ghosts.has(item.exerciseId) || session.deload
        ? Promise.resolve(ghostOf(item.exerciseId))
        : (ghostRead.current ?? Promise.resolve(null)).then((m) => m?.get(item.exerciseId) ?? null)
    const { set, pr } = await logSet(session, item, values, 'work')
    haptic(pr && !celebrated.current.has(e.id) ? 'pr' : 'success')
    // Counts come from the database, not from the render this tap was made in: a tap queued
    // behind a slow save would otherwise miss the set saved just before it.
    const [row, logged] = await Promise.all([
      db.sessions.get(session.id),
      db.sets.where('sessionId').equals(session.id).toArray(),
    ])
    const items = row?.items ?? session.items
    const doneOf = (i: SessionItem) =>
      logged.filter(
        (x) => x.slotId === i.slotId && x.exerciseId === i.exerciseId && x.kind === 'work',
      ).length
    const plannedOf = (i: SessionItem) => Math.max(1, i.prescription.sets + i.extraSets)
    const me = items.find((i) => i.slotId === item.slotId) ?? item
    const doneNow = doneOf(me)
    const lastOfExercise = doneNow >= plannedOf(me)
    const sessionDone = items.every((i) => doneOf(i) >= plannedOf(i))
    setDraft((d) => {
      const { [item.slotId]: _drop, ...rest } = d
      return rest
    })
    // Supersets (ADR-025): straight on to the partner, then one rest for the pair.
    const flow = afterSet(
      items.map((i) => ({
        slotId: i.slotId,
        ...(i.superset === undefined ? {} : { superset: i.superset }),
        restSec: i.prescription.restSec,
        done: doneOf(i),
        planned: plannedOf(i),
      })),
      item.slotId,
    )
    if (!sessionDone && flow.restSec > 0) {
      setRestTotal(flow.restSec * 1000)
      await startRest(session.id, flow.restSec)
    } else {
      // Last set: no timer chiming over the finish panel. Mid-superset: no rest before A2.
      await setRest(session.id, null)
    }
    // Purana Tu vs Naya Tu (ADR-028): this set against the same set last time. Its place among
    // this exercise's sets today is its place in the race (orders can skip after a delete).
    const position =
      logged.filter(
        (x) => x.slotId === item.slotId && x.exerciseId === item.exerciseId && x.kind === 'work',
      ).length - 1
    const rival = ghostSet(await ghostNow, position)
    const outcome = rival ? compareSet(set, rival, e.load, { noEstimate }) : null
    let won = ''
    if (rival && outcome === 'beat') {
      const h = liveHint(set, rival, e.load, { noEstimate })
      // A dumbbell pair's gain is per hand, as on the PR overlay (pass 86).
      const gain =
        h.kind === 'ahead' ? gainText(h, e.load, units, perHand(e)) : { shown: '', spoken: '' }
      // Does "Set done" still log this exercise once the set is in? Mid-superset it is the
      // partner's (no rest between them), after the last set the next exercise's.
      const stays = flow.next !== null ? flow.next === item.slotId : !lastOfExercise
      setNayaTu({ key: set.id, gain: gain.shown, above: !stays })
      won = ` Naya tu jeeta: ${gain.spoken} vs last time.`
    }
    if (outcome === 'beat' || outcome === 'under')
      void pick(outcome === 'beat' ? 'ghost_beat' : 'ghost_under', { exercise: e.name }).then(
        (text) => {
          if (text) setRestNote({ setId: set.id, outcome, text })
        },
      )
    // The flow only moves focus if the user hasn't picked an exercise since this tap: a card
    // tapped while this set was saving wins over the superset's automatic next.
    if (userPicks.current === picksAtTap) {
      if (flow.next) setFocus(flow.next)
      else if (lastOfExercise) setFocus(null)
    }
    // Screen readers hear where the set panel went: in a superset it changes exercise.
    const nextItem = flow.next
      ? items.find((i) => i.slotId === flow.next)
      : doneNow < plannedOf(me)
        ? me
        : items.find((i) => doneOf(i) < plannedOf(i))
    const what = nextItem
      ? `${[supersetTag(items, nextItem.slotId), exercise(nextItem.exerciseId).name]
          .filter(Boolean)
          .join(' ')}, set ${String(doneOf(nextItem) + 1)} of ${String(plannedOf(nextItem))}`
      : ''
    // If the user picked another card while this set saved, the panel follows the pick: don't
    // announce the superset's automatic next.
    const picked = userPicks.current !== picksAtTap
    // The effort question shows up silently otherwise: lead with it when this set finished an
    // exercise that isn't rated yet (rest and finish panels are where it is asked).
    const ask =
      lastOfExercise &&
      !(row && effortOf(row, me.slotId, me.exerciseId)) &&
      (sessionDone || flow.restSec > 0)
        ? `${exercise(me.exerciseId).name} kaisa laga? `
        : ''
    if (sessionDone) say(`${ask}All sets done.${won}`)
    else if (flow.restSec > 0)
      say(
        `${ask}Rest ${String(flow.restSec)} seconds.${what && !picked ? ` Next: ${what}.` : ''}${won}`,
      )
    else if (picked) say(`Set saved.${won}`)
    else if (nextItem) say(`Superset: now ${what}, no rest.${won}`)
    // One celebration per exercise per session: three sets at a new best are one PR, not three.
    if (pr && !celebrated.current.has(e.id)) {
      celebrated.current.add(e.id)
      await celebrate(pr, e)
    }
  }

  // Effort questions come from the data, so a reload keeps them: every exercise trained to the
  // end that is not rated yet, the most recently finished first. A superset finishes A1 and then
  // A2 with no rest in between, and both are asked. An exercise swapped out mid-session is as
  // finished as it will get, so it is asked too, under its own name (ratings are per exercise).
  const pendingEffort = session.items
    .flatMap((i) => {
      const inSlot = sets.filter((x) => x.slotId === i.slotId && x.kind === 'work')
      return [...new Set(inSlot.map((x) => x.exerciseId))].map((exerciseId) => ({
        slotId: i.slotId,
        exerciseId,
        finished: exerciseId === i.exerciseId ? !isOpen(i) : true,
        at: Math.max(...inSlot.filter((x) => x.exerciseId === exerciseId).map((x) => x.doneAt)),
      }))
    })
    .filter((t) => t.finished && !effortOf(session, t.slotId, t.exerciseId))
    .sort((a, b) => b.at - a.at)
  const effortTarget = pendingEffort[0] ?? null

  // Keyboard users would have to Shift+Tab a long way to the rating question that just
  // appeared: take them to it. Pointer users keep their focus (a moving focus ring is noise).
  const keyboardUser = useRef(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') keyboardUser.current = true
    }
    const onPointer = () => {
      keyboardUser.current = false
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])
  const askKey = effortTarget ? effortKey(effortTarget.slotId, effortTarget.exerciseId) : ''
  const asking = askKey !== '' && (resting || !current)
  useEffect(() => {
    if (!asking || !keyboardUser.current) return
    dock.current
      ?.querySelector<HTMLElement>('[role="group"][aria-label^="How hard was"] button')
      ?.focus()
  }, [asking, askKey])

  function saveEffort(eff: Effort) {
    // The next question appears in the same place: a double tap must not answer it too.
    const t = effortTarget
    if (!t || isCooling()) return
    cool()
    void setEffort(session.id, t.slotId, t.exerciseId, eff)
    // Also record RIR on that exercise's last set, so progression can use it.
    const last = sets
      .filter((x) => x.slotId === t.slotId && x.exerciseId === t.exerciseId && x.kind === 'work')
      .sort((a, b) => a.order - b.order)
      .pop()
    if (last) void updateSet(last.id, { rir: EFFORT_RIR[eff] })
    // The next waiting question replaces this one in place: say so.
    const nextAsk = pendingEffort.find(
      (x) => x.slotId !== t.slotId || x.exerciseId !== t.exerciseId,
    )
    say(nextAsk ? `Saved. ${exercise(nextAsk.exerciseId).name} kaisa laga?` : 'Saved.')
  }

  async function celebrate(pr: PR, e: ExerciseDef) {
    const { value, delta } = prText(pr, e, units)
    prCount.current += 1
    const line = await pick('new_pr', { exercise: e.name })
    if (prCount.current === 1) setCelebration({ value, delta, name: e.name, line })
    else
      toast(`Naya PR: ${e.name} · ${value.shown}`, 'gold', `Naya PR: ${e.name} · ${value.spoken}`)
  }

  /** The logger's ghost line for the set about to be logged (null: none, e.g. a first time). */
  function ghostView(item: SessionItem): GhostView | null {
    const history = ghosts.get(item.exerciseId)
    if (!history) return null // still loading, or never done before
    if (session.deload) return { kind: 'deload' }
    const rival = ghostSet(history, work(item).length)
    if (!rival) return { kind: 'bonus' }
    const e = exercise(item.exerciseId)
    const hint = liveHint(setValues(e, valuesFor(item)), rival, e.load, { noEstimate, gentle })
    return {
      kind: 'race',
      was: setText(rival, e, units),
      line: hintParts(hint, e.load, units, perHand(e)),
      ahead: hint.kind === 'ahead',
      setNo: work(item).length + 1,
    }
  }

  if (!plan || !profile || !ctx) return null
  const elapsed = now - session.startedAt
  const infoItem =
    sheet && 'slotId' in sheet ? session.items.find((i) => i.slotId === sheet.slotId) : undefined

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <div className={styles.barText}>
          <h1 className={styles.title}>{DAY_NAMES[session.kind]}</h1>
          <p className={styles.sub}>
            <span className="num">{formatClock(elapsed)}</span>
            {session.deload ? ' · deload' : ` · week ${String(session.week + 1)}`}
            {session.atHome ? ' · ghar pe' : ''}
          </p>
          <SessionProgress
            parts={session.items.map((i) => ({
              done: Math.min(work(i).length, planned(i)),
              planned: planned(i),
            }))}
          />
        </div>
        {/* Right after the heading (where focus lands on a new screen) and before every other
              control: every card's buttons come before the set panel, so skip straight to it. */}
        <a
          className={styles.skipLink}
          href="#set-panel"
          onClick={(ev) => {
            ev.preventDefault()
            focusDock()
          }}
        >
          Seedha set panel pe jao
        </a>
        <Button
          variant="secondary"
          // Until the logged sets have loaded, the finish sheet would think there are none and
          // offer a one-step discard of a workout that has sets.
          aria-disabled={!setsLoaded}
          onClick={() => {
            if (!setsLoaded) return
            setSheet({ kind: 'finish' })
          }}
        >
          Finish
        </Button>
      </header>

      <p className="visually-hidden" aria-live="polite">
        {announce.text}
        {announce.n % 2 === 1 ? '\u00a0' : ''}
      </p>
      <main className={styles.list} aria-label="Exercises">
        <LoveLine text={startLine} />
        {session.items.map((item, idx) => {
          const e = exercise(item.exerciseId)
          const done = work(item)
          const total = planned(item)
          const isCurrent = current?.slotId === item.slotId
          const tag = supersetTag(session.items, item.slotId)
          const v = valuesFor(item)
          const step = loadStep(e, units)
          const ghost = ghostOf(item.exerciseId)
          const warm =
            done.length === 0 &&
            e.load === 'weight' &&
            item.target.rule !== 'calibrate' &&
            (v.kg ?? 0) >= 20 &&
            v.kg !== null &&
            (item.prescription.type === 'heavy' || item.prescription.type === 'compound')
              ? warmups(v.kg, item.prescription.type, units, standardBar(e), step)
              : []
          return (
            <section
              key={item.slotId}
              ref={(el) => {
                if (el) cardRefs.current.set(item.slotId, el)
                else cardRefs.current.delete(item.slotId)
              }}
              className={`${styles.card} ${isCurrent ? styles.cardNow : ''} ${done.length >= total ? styles.cardDone : ''} ${tag ? (tag.endsWith('1') ? styles.pairFirst : styles.pairSecond) : ''}`}
              aria-label={e.name}
            >
              <div className={styles.cardHead}>
                <button
                  type="button"
                  className={styles.nameBtn}
                  onClick={() => {
                    if (!isCooling()) setSheet({ kind: 'info', slotId: item.slotId })
                  }}
                >
                  <span className={styles.region}>
                    {String(idx + 1).padStart(2, '0')} · {regionInfo(item.region).label}
                    {tag ? <span className={styles.pairTag}> · Superset {tag}</span> : null}
                  </span>
                  <span className={styles.name}>
                    {/* The title row opens the exercise's sheet; the chip only says so. It sits
                        in the name's end padding, so it never wraps onto a line of its own. */}
                    <span className={styles.nameText}>
                      {/* First in the flow: a placeholder after the name would be a line break
                          opportunity of its own. Placed at the end of the last line by CSS. */}
                      <span className={styles.infoChip} aria-hidden="true">
                        <Icon name="info" size={16} />
                      </span>
                      {e.name}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.why}
                  onClick={() => {
                    if (!isCooling()) setSheet({ kind: 'why', slotId: item.slotId })
                  }}
                  aria-label={`Kyun? Why this target for ${e.name}`}
                >
                  Kyun?
                </button>
                <button
                  type="button"
                  className={styles.why}
                  onClick={() => {
                    if (!isCooling()) setSheet({ kind: 'swap', slotId: item.slotId })
                  }}
                  aria-label={`Swap ${e.name}`}
                >
                  <Icon name="swap" size={18} />
                </button>
              </div>
              <p className={styles.rx}>
                {rxLabel({ ...item.prescription, sets: total })}
                {e.unilateral ? ' · per side' : ''}
              </p>
              {item.graduatedFrom ? (
                <p className={styles.warm}>
                  Promotion! {exercise(item.graduatedFrom).name} se graduate ho gaye.
                </p>
              ) : null}
              {sets.some(
                (x) =>
                  x.slotId === item.slotId && x.exerciseId !== item.exerciseId && x.kind === 'work',
              ) ? (
                <p className={styles.warm}>
                  Aaj pehle:{' '}
                  {[
                    ...new Set(
                      sets
                        .filter((x) => x.slotId === item.slotId && x.exerciseId !== item.exerciseId)
                        .map((x) => x.exerciseId),
                    ),
                  ]
                    .map(
                      (id) =>
                        `${exercise(id).name} (${String(sets.filter((x) => x.slotId === item.slotId && x.exerciseId === id && x.kind === 'work').length)})`,
                    )
                    .join(', ')}
                </p>
              ) : null}
              {warm.length > 0 ? (
                <p className={styles.warm}>
                  Warm-up:{' '}
                  {warm
                    .map((w) => `${String(toDisplayWeight(w.kg, units))}×${String(w.reps)}`)
                    .join(' · ')}
                </p>
              ) : null}
              <ol className={styles.sets}>
                {/* Every logged set is shown, even if the plan says fewer. */}
                {Array.from({ length: Math.max(total, done.length) }, (_, i) => {
                  const s = done[i]
                  const label = s
                    ? setText(s, e, units)
                    : `${v.kg !== null && e.load !== 'reps' ? `${String(toDisplayWeight(v.kg, units))} × ` : ''}${String(Math.round(v.value))}${e.load === 'time' ? ' s' : ''}`
                  // Each row races the same set last time; a win glows for the rest of the day.
                  const rival = ghostSet(ghost, i)
                  const beat =
                    s !== undefined &&
                    rival !== null &&
                    compareSet(s, rival, e.load, { noEstimate }) === 'beat'
                  // Logged on this screen just now (not on a reload): the row stamps in.
                  const fresh =
                    s !== undefined && s.doneAt >= mountedAt && now - s.doneAt < STAMP_MS
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        className={`${styles.set} ${s ? styles.setDone : ''} ${!s && isCurrent && i === done.length ? styles.setNow : ''} ${beat ? styles.setBeat : ''} ${fresh ? styles.setStamp : ''}`}
                        onClick={() => {
                          // A ghost tap (the second touch of a double tap, landing after the
                          // rest bar or a sheet closed) must not pick or open anything.
                          if (isCooling()) return
                          if (s) setSheet({ kind: 'edit', set: s })
                          else {
                            userPicks.current += 1
                            setFocus(item.slotId)
                            keepOpen() // a set picked mid-rest is a set about to be adjusted
                          }
                        }}
                        aria-label={
                          s
                            ? `${label}: set ${String(i + 1)} done, tap to edit${beat ? `. Naya tu jeeta: last time ${setText(rival, e, units)}` : ''}`
                            : `${label}: set ${String(i + 1)}`
                        }
                      >
                        <span className={styles.setNo}>
                          {s ? <Icon name="check" size={16} /> : i + 1}
                        </span>
                        <span className={`${styles.setVal} num`}>{label}</span>
                        {s && s.rir !== null ? (
                          <span className={styles.rir}>RIR {s.rir}</span>
                        ) : null}
                        {beat ? (
                          <span className={styles.beatTag} aria-hidden="true">
                            <Icon name="heart" size={12} />
                            Naya tu
                          </span>
                        ) : !s && rival ? (
                          // Last time's numbers beside today's plan: the race at a glance.
                          <span className={`${styles.ghostWas} num`} aria-hidden="true">
                            <GhostGlyph size={14} />
                            {setText(rival, e, units)}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  )
                })}
              </ol>
              <div className={styles.setTools}>
                <button
                  type="button"
                  className={styles.tool}
                  onClick={() => {
                    if (!isCooling()) void addExtraSet(session.id, item.slotId, 1)
                  }}
                  aria-label={`Add a set to ${e.name}`}
                >
                  <Icon name="plus" size={16} /> Set
                </button>
                {total > done.length && total > 1 ? (
                  <button
                    type="button"
                    className={styles.tool}
                    onClick={() => {
                      if (!isCooling()) void addExtraSet(session.id, item.slotId, -1)
                    }}
                    aria-label={`Remove a set from ${e.name}`}
                  >
                    <Icon name="minus" size={16} /> Set
                  </button>
                ) : null}
                {effortOf(session, item.slotId, item.exerciseId) ? (
                  <span className={styles.effortTag}>
                    {
                      EFFORTS.find(
                        (x) => x.value === effortOf(session, item.slotId, item.exerciseId),
                      )?.label
                    }
                  </span>
                ) : null}
              </div>
            </section>
          )
        })}
      </main>

      <div
        ref={dock}
        id="set-panel"
        tabIndex={-1}
        className={`${styles.dock} ${resting ? styles.dockResting : ''}`}
      >
        {nayaTu ? <NayaTu key={nayaTu.key} gain={nayaTu.gain} above={nayaTu.above} /> : null}
        {resting ? (
          <RestPanel
            calm={folded}
            remaining={remaining}
            total={restTotalMs}
            anchor={restStart}
            sinceStart={now - restStart}
            // After a race won or lost, the rest speaks to it; otherwise the usual rest line. It
            // shows only while the rest has the screen: one love line at a time, never beside the
            // logger or the finish line.
            kicker={restKicker}
            line={folded ? (raceNote ?? restLine) : null}
            effortFor={effortTarget ? exercise(effortTarget.exerciseId).name : null}
            onEffort={(eff) => {
              saveEffort(eff)
            }}
            onAdjust={(sec) => {
              if (session.restEndsAt === null) return
              // ±15 in the first 2 s is someone using the open dock: like a step, the keypad or
              // a picked set, it keeps the logger open for this rest. Once folded it stays folded.
              if (!folded) keepOpen()
              const ends = Math.max(Date.now(), session.restEndsAt + sec * 1000)
              const applied = Math.round((ends - session.restEndsAt) / 1000)
              setRestTotal(Math.max(5000, restTotalMs + applied * 1000))
              void setRest(session.id, ends, applied)
            }}
            onTouch={() => {
              setRestTouchedAt(Date.now())
            }}
            onSkip={() => {
              // Skip opens the logger now, as the person's own change, instead of when the
              // database write lands (which would look like the dock moving by itself).
              keepOpen()
              cool() // the rest bar closes: the second touch would land on what's underneath
              stopSpeech() // the rest is over: no "Chalo" for it
              void setRest(session.id, null)
            }}
            cooling={cooling}
          />
        ) : null}
        {current && setsLoaded && folded ? (
          <NextRow
            item={current}
            values={valuesFor(current)}
            setNo={work(current).length + 1}
            total={planned(current)}
            tag={supersetTag(session.items, current.slotId)}
            units={units}
            cooling={cooling}
            onOpen={() => {
              if (isCooling()) return
              byPerson.current = true
              setOpenFor(restStart)
            }}
            onPress={() => {
              // A thumb on the row is someone acting: like a press on the rest, nothing automatic
              // may move under it (ADR-028 §7).
              setRestTouchedAt(Date.now())
            }}
          />
        ) : current && setsLoaded ? (
          <SetPanel
            item={current}
            values={valuesFor(current)}
            setNo={work(current).length + 1}
            total={planned(current)}
            tag={supersetTag(session.items, current.slotId)}
            ghost={ghostView(current)}
            burst={now - burst.at < HEARTS_MS ? burst.n : 0}
            cooling={cooling}
            line={lastLine?.slotId === current.slotId && onLastSet ? lastLine.text : null}
            units={units}
            // ± steps stay live: a stray step is visible and undone with one tap. Opening the
            // keypad (an overlay) is what a ghost tap must not do. Only the moment the dock
            // changes shape (the logger folding or opening) ignores steps too.
            shifting={shifting}
            onChange={(v) => {
              if (shiftGuard.active()) return
              keepOpen()
              setDraft((d) => ({ ...d, [current.slotId]: v }))
            }}
            onPad={(which) => {
              if (isCooling()) return
              keepOpen()
              setPad(which)
            }}
            onDone={() => {
              onSetDone()
            }}
          />
        ) : !setsLoaded ? null : (
          <div className={styles.finishPanel}>
            {effortTarget && !resting ? (
              <EffortAsk
                cooling={cooling}
                name={exercise(effortTarget.exerciseId).name}
                onEffort={(eff) => {
                  saveEffort(eff)
                }}
              />
            ) : (
              <p className={styles.finishText}>Sab sets ho gaye. Ab date khatam karte hain?</p>
            )}
            <Button
              size="hero"
              block
              aria-disabled={cooling}
              data-primary
              onClick={() => {
                // A double tap on the last set must not open the finish sheet.
                if (isCooling()) return
                setSheet({ kind: 'finish' })
              }}
            >
              Workout poora karo
            </Button>
          </div>
        )}
        <p className="visually-hidden" aria-live="polite">
          {resting && remaining <= 0 ? 'Rest khatam. Next set.' : ''}
        </p>
      </div>

      {current ? (
        <>
          <Keypad
            open={pad === 'kg'}
            title={exercise(current.exerciseId).load === 'reps' ? 'Added weight' : 'Weight'}
            unit={unitOf(exercise(current.exerciseId), units).shown}
            spokenUnit={unitOf(exercise(current.exerciseId), units).spoken}
            initial={toDisplayWeight(valuesFor(current).kg ?? 0, units)}
            decimals
            max={units === 'metric' ? 1000 : 2200}
            onClose={() => {
              setPad(null)
            }}
            onDone={(n) => {
              setDraft((d) => ({
                ...d,
                [current.slotId]: {
                  ...valuesFor(current),
                  kg: weightFromInput(n, valuesFor(current).kg, units),
                },
              }))
              setPad(null)
            }}
          />
          <Keypad
            open={pad === 'value'}
            title={exercise(current.exerciseId).load === 'time' ? 'Seconds' : 'Reps'}
            unit={exercise(current.exerciseId).load === 'time' ? 'sec' : 'reps'}
            initial={valuesFor(current).value}
            decimals={false}
            max={exercise(current.exerciseId).load === 'time' ? 3600 : 200}
            onClose={() => {
              setPad(null)
            }}
            onDone={(n) => {
              setDraft((d) => ({
                ...d,
                [current.slotId]: { ...valuesFor(current), value: Math.round(n) },
              }))
              setPad(null)
            }}
          />
        </>
      ) : null}

      {infoItem && sheet?.kind === 'info' ? (
        <ExerciseSheet
          open
          onClose={() => {
            setSheet(null)
          }}
          exercise={exercise(infoItem.exerciseId)}
          region={infoItem.region}
          injuries={ctx.injuries}
          onSwap={() => {
            setSheet({ kind: 'swap', slotId: infoItem.slotId })
          }}
        />
      ) : null}
      {infoItem && sheet?.kind === 'swap' ? (
        <AlternativesSheet
          open
          onClose={() => {
            setSheet(null)
          }}
          region={infoItem.region}
          role={infoItem.role}
          ctx={ctx}
          currentId={infoItem.exerciseId}
          exclude={session.items
            .filter((i) => i.slotId !== infoItem.slotId)
            .map((i) => i.exerciseId)}
          scopes={['today', 'always']}
          onPick={(id, scope) => {
            cool() // the sheet closes: a double tap's second touch lands on the panel beneath
            setDraft((d) => {
              const { [infoItem.slotId]: _drop, ...rest } = d
              return rest
            })
            void swapInSession(session, plan, infoItem.slotId, id, units).then(async () => {
              if (scope === 'always') await setSlotExercise(session.planId, infoItem.slotId, id)
              toast(
                scope === 'always'
                  ? `Hamesha ke liye: ${exercise(id).name}`
                  : `Sirf aaj: ${exercise(id).name}`,
                'plain',
              )
            })
          }}
        />
      ) : null}
      <Sheet
        open={infoItem !== undefined && sheet?.kind === 'why'}
        onClose={() => {
          setSheet(null)
        }}
        title="Kyun yeh target?"
      >
        {infoItem ? (
          <p className={styles.whyText}>
            {explainTarget(
              infoItem.target,
              units,
              exercise(infoItem.exerciseId).load === 'time' ? 'sec' : 'reps',
              perHand(exercise(infoItem.exerciseId)),
            )}
          </p>
        ) : null}
      </Sheet>
      {sheet?.kind === 'edit' ? (
        <EditSet
          set={sheet.set}
          units={units}
          onClose={() => {
            setSheet(null)
          }}
          onDeleted={() => {
            if (resting && openFor === restStart) setCarryFrom(restStart)
          }}
        />
      ) : null}
      <Sheet
        open={sheet?.kind === 'finish'}
        onClose={() => {
          setSheet(null)
          setConfirmDiscard(false)
        }}
        title={loggedCount > 0 ? 'Aaj ki date poori?' : 'Workout discard karein?'}
        stepKey={confirmDiscard ? 'discard' : 'finish'}
      >
        <div className={styles.sheetStack}>
          <p className={styles.whyText}>
            {loggedCount > 0
              ? `${String(loggedCount)} ${loggedCount === 1 ? 'set' : 'sets'} save ho jayenge.${firstOpen ? ' Baaki sets skip, koi penalty nahi.' : ''}`
              : 'Abhi tak koi set log nahi hua, save karne ko kuch nahi hai.'}
          </p>
          {loggedCount > 0 ? (
            <Button
              size="hero"
              block
              onClick={() => {
                if (finishing.current) return // a double tap finishes once
                finishing.current = true
                stopSpeech()
                void finishSession(session.id).then(
                  () => {
                    forgetRestOpen() // its rest ends with the workout (not before: it may fail)
                    haptic('success')
                    navigate(`/summary/${session.id}`, { replace: true })
                    // Ask once more not to have our data evicted, now that there is real
                    // history to lose (browsers decide on engagement; the first ask, at
                    // onboarding, often comes too early). Only once: Firefox shows a prompt.
                    if (!settings.persistAsked) {
                      void updateSettings({ persistAsked: true })
                      void requestPersistence()
                    }
                  },
                  (e: unknown) => {
                    finishing.current = false
                    toast(finishErrorText(e), 'plain')
                    if (e instanceof PlanUpdateError)
                      navigate(`/summary/${session.id}`, { replace: true })
                  },
                )
              }}
            >
              Haan, finish karo
            </Button>
          ) : null}
          <Button
            variant={loggedCount > 0 ? 'secondary' : 'primary'}
            size="lg"
            block
            // The confirm step puts focus on the safe choice (WAI-ARIA alert dialog): a held Enter
            // that repeats after the link vanished must not land on the red delete button.
            data-autofocus
            onClick={() => {
              setSheet(null)
              setConfirmDiscard(false)
            }}
          >
            {loggedCount > 0 ? 'Abhi nahi, continue' : 'Abhi nahi'}
          </Button>
          {confirmDiscard || loggedCount === 0 ? (
            <Button
              variant="danger"
              block
              onClick={() => {
                // Deletes the whole workout: never on the second touch of a double tap, and the
                // one-step "nothing logged" discard checks the database, not this screen.
                if (isCooling()) return
                void (async () => {
                  if (loggedCount === 0 && !confirmDiscard) {
                    const saved = await db.sets.where('sessionId').equals(session.id).count()
                    if (saved > 0) {
                      toast('Is workout mein sets saved hain: pehle unhe dekh lo.', 'plain')
                      setSheet(null)
                      return
                    }
                  }
                  await discardSession(session.id)
                  forgetRestOpen()
                  navigate('/', { replace: true })
                })()
              }}
            >
              <Icon name="trash" size={18} />
              {loggedCount > 0
                ? `Haan, ${String(loggedCount)} ${loggedCount === 1 ? 'set' : 'sets'} delete karo`
                : 'Haan, discard'}
            </Button>
          ) : (
            <button
              type="button"
              className={styles.discardLink}
              onClick={() => {
                if (isCooling()) return
                cool() // the red delete button appears where this tap's double would land
                setConfirmDiscard(true)
              }}
            >
              Yeh workout discard karo…
            </button>
          )}
        </div>
      </Sheet>

      {celebration ? (
        <PRCelebration
          value={celebration.value}
          delta={celebration.delta}
          exerciseName={celebration.name}
          line={celebration.line}
          onDone={() => {
            setCelebration(null)
          }}
        />
      ) : null}
    </div>
  )
}

function setText(s: GhostSet, e: ExerciseDef, units: Units): string {
  if (e.load === 'time')
    return `${s.kg ? `${String(toDisplayWeight(s.kg, units))} × ` : ''}${String(s.sec ?? 0)} s`
  if (e.load === 'reps')
    return `${String(s.reps ?? 0)} reps${s.kg ? ` +${String(toDisplayWeight(s.kg, units))}` : ''}`
  return `${String(toDisplayWeight(s.kg ?? 0, units))} × ${String(s.reps ?? 0)}`
}

/** Today's set against last time's, short: "7 vs 8 reps" at the same weight, else both in full. */
function versus(a: GhostSet, b: GhostSet, e: ExerciseDef, units: Units): string {
  const sameKg = Math.abs((a.kg ?? 0) - (b.kg ?? 0)) < 0.03
  if (!sameKg) return `${setText(a, e, units)} vs ${setText(b, e, units)}`
  if (e.load === 'time') return `${String(a.sec ?? 0)} vs ${String(b.sec ?? 0)} s`
  return `${String(a.reps ?? 0)} vs ${String(b.reps ?? 0)} reps`
}

/**
 * The header's session progress: one thin segment per exercise, each filled by its share of sets
 * done. It replaces the header's muscle maps; screen readers get the same as words.
 */
function SessionProgress({ parts }: { parts: { done: number; planned: number }[] }) {
  const done = parts.reduce((n, p) => n + p.done, 0)
  const planned = parts.reduce((n, p) => n + p.planned, 0)
  const finished = parts.filter((p) => p.done >= p.planned).length
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label="Aaj ka workout"
      aria-valuemin={0}
      aria-valuemax={planned}
      aria-valuenow={done}
      aria-valuetext={`${String(done)} of ${String(planned)} sets done, ${String(finished)} of ${String(parts.length)} exercises`}
    >
      {parts.map((p, i) => (
        <span key={i} className={styles.segment}>
          <span
            className={styles.segmentFill}
            style={{ transform: `scaleX(${String(p.planned > 0 ? p.done / p.planned : 0)})` }}
          />
        </span>
      ))}
    </div>
  )
}

/**
 * The calm rest's folded logger: one row with the next set ("Agla: 32.5 × 7 · Set 3/3"). A tap
 * opens the logger; the row shares the double-tap guard, since it lands where "Set done" was.
 */
function NextRow({
  item,
  values,
  setNo,
  total,
  tag,
  units,
  cooling,
  onOpen,
  onPress,
}: {
  item: SessionItem
  values: Values
  setNo: number
  total: number
  tag: string | null
  units: Units
  cooling: boolean
  onOpen: () => void
  /** A pointer going down on the row, ignored or not. */
  onPress: () => void
}) {
  const e = exercise(item.exerciseId)
  return (
    <button
      type="button"
      className={styles.nextRow}
      aria-expanded={false}
      aria-disabled={cooling}
      data-primary
      onPointerDown={onPress}
      onClick={onOpen}
    >
      <span className={styles.nextText}>
        <span className={styles.nextName}>
          {tag ? `${tag} · ` : ''}
          {e.name}
        </span>
        <span className={styles.nextSet}>
          Agla: <span className="num">{setText(setValues(e, values), e, units)}</span>
          <span className={styles.nextOf}>
            {' '}
            · Set {setNo}/{total}
          </span>
        </span>
      </span>
      <span className="visually-hidden">. Badalne ke liye kholo</span>
      <Icon name="next" size={20} />
    </button>
  )
}

const LIMIT = { kgMetric: 1000, kgImperial: 2200, reps: 200, sec: 3600 }

function SetPanel({
  item,
  values,
  setNo,
  total,
  tag,
  ghost,
  burst,
  line,
  cooling,
  shifting,
  units,
  onChange,
  onPad,
  onDone,
}: {
  item: SessionItem
  values: Values
  setNo: number
  total: number
  tag: string | null
  /** Last time's same set, and how today's values compare (ADR-028). */
  ghost: GhostView | null
  /** Counts the sets logged here: each one sends hearts up from the button. */
  burst: number
  /** Just logged a set: taps are ignored for a moment (double-tap guard). */
  cooling: boolean
  /** The dock just folded or opened: ± steps are ignored for a moment too. */
  shifting: boolean
  /** A copy-bank line for the exercise's last set. */
  line: string | null
  units: Units
  onChange: (v: Values) => void
  onPad: (which: 'kg' | 'value') => void
  onDone: () => void
}) {
  const e = exercise(item.exerciseId)
  const step = loadStep(e, units)
  const unit = unitOf(e, units)
  const plates = standardBar(e) && values.kg !== null ? platesPerSide(values.kg, units) : null
  const showKg = e.load === 'weight' || (e.load === 'time' && values.kg !== null)
  const maxKg = fromDisplayWeight(units === 'metric' ? LIMIT.kgMetric : LIMIT.kgImperial, units)
  const maxValue = e.load === 'time' ? LIMIT.sec : LIMIT.reps
  const missingKg = e.load === 'weight' && (values.kg === null || values.kg <= 0)
  return (
    <div
      className={styles.setPanel}
      id="set-logger"
      role="group"
      aria-label={`${e.name}: set ${String(setNo)} of ${String(total)}`}
      tabIndex={-1}
      data-logger
    >
      <p className={styles.panelHead}>
        <span className={styles.panelName}>{e.name}</span>
        <span className="num">
          {tag ? `${tag} · ` : ''}Set {setNo} of {total}
          {e.unilateral ? ' · per side' : ''}
        </span>
      </p>
      {line ? <p className={styles.panelLine}>{line}</p> : null}
      {ghost ? (
        <GhostLine view={ghost} />
      ) : item.target.rule === 'calibrate' && e.load !== 'reps' ? (
        <p className={styles.calibrate}>
          Pehli baar: halka shuru karo, yahin se calibrate karenge.
        </p>
      ) : null}
      {showKg ? (
        <Stepper
          label="Weight"
          display={values.kg === null ? '—' : String(toDisplayWeight(values.kg, units))}
          unit={unit.shown}
          spokenUnit={unit.spoken}
          onStep={(dir) => {
            onChange({ ...values, kg: Math.min(maxKg, Math.max(0, (values.kg ?? 0) + dir * step)) })
          }}
          onEdit={() => {
            onPad('kg')
          }}
          stepsOff={shifting}
          editOff={cooling}
        />
      ) : null}
      <Stepper
        label={e.load === 'time' ? 'Seconds' : 'Reps'}
        display={String(Math.round(values.value))}
        unit={e.load === 'time' ? 'sec' : 'reps'}
        onStep={(dir) => {
          onChange({
            ...values,
            value: Math.min(
              maxValue,
              Math.max(0, values.value + dir * (e.load === 'time' ? 5 : 1)),
            ),
          })
        }}
        onEdit={() => {
          onPad('value')
        }}
        stepsOff={shifting}
        editOff={cooling}
      />
      {plates ? (
        <div className={styles.plates}>
          <Barbell plates={plates} units={units} />
        </div>
      ) : null}
      <div className={styles.doneWrap}>
        <Button
          size="hero"
          block
          onClick={onDone}
          disabled={missingKg || values.value <= 0}
          aria-disabled={cooling}
          data-primary
        >
          <Icon name="check" /> Set done
        </Button>
        {burst > 0 ? <HeartBurst key={burst} n={burst} /> : null}
      </div>
    </div>
  )
}

/** Plate maths and bar-weight warm-up floors only apply to a standard Olympic bar. */
function standardBar(e: ExerciseDef): boolean {
  return e.equipment.includes('barbell') && !NON_STANDARD_BAR.has(e.id)
}
const NON_STANDARD_BAR = new Set([
  'landmine-press',
  'inverted-row',
  'ez-skull-crusher',
  'barbell-curl',
  'reverse-barbell-curl',
  'wide-grip-upright-row',
])

function EffortAsk({
  name,
  onEffort,
  cooling,
}: {
  name: string
  onEffort: (e: Effort) => void
  cooling: boolean
}) {
  return (
    <div className={styles.effort}>
      <p className={styles.effortQ}>{name} kaisa laga?</p>
      <div className={styles.effortRow} role="group" aria-label={`How hard was ${name}`}>
        {EFFORTS.map((x) => (
          <button
            key={x.value}
            type="button"
            className={styles.effortBtn}
            aria-disabled={cooling}
            onClick={() => {
              onEffort(x.value)
            }}
          >
            {x.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * The rest: "Saans", the breathing ring, with −15 / +15 / Skip. Calm (the logger folded into its
 * row): the ring is big and centred, the rest line under it with its kicker, the controls in one
 * row. Beside an open logger: a compact ring with the controls, and no line.
 */
function RestPanel({
  calm,
  remaining,
  total,
  anchor,
  sinceStart,
  kicker,
  line,
  effortFor,
  onEffort,
  onAdjust,
  onSkip,
  onTouch,
  cooling,
}: {
  calm: boolean
  remaining: number
  total: number
  /** When this rest began: a new rest restarts the breath. */
  anchor: number
  sinceStart: number
  /** Which set the line speaks to ("Set 1 · 7 vs 8 reps"). */
  kicker: string | null
  line: string | null
  cooling: boolean
  effortFor: string | null
  onEffort: (e: Effort) => void
  onAdjust: (sec: number) => void
  onSkip: () => void
  /** Any press on the rest (a pointer going down, a click or Enter), ignored or not. */
  onTouch: () => void
}) {
  const controls = (
    <div className={styles.restControls}>
      <button
        type="button"
        className={styles.adjust}
        aria-disabled={cooling}
        onClick={() => {
          if (!cooling) onAdjust(-15)
        }}
        aria-label="−15: rest 15 seconds less"
      >
        −15
      </button>
      <button
        type="button"
        className={styles.adjust}
        aria-disabled={cooling}
        onClick={() => {
          if (!cooling) onAdjust(15)
        }}
        aria-label="+15: rest 15 seconds more"
      >
        +15
      </button>
      <button
        type="button"
        className={styles.skip}
        aria-disabled={cooling}
        onClick={() => {
          if (!cooling) onSkip()
        }}
        aria-label="Skip: end rest now"
      >
        Skip
      </button>
    </div>
  )
  return (
    // Captured before any button's own handler, so a press the double-tap guard ignores still
    // counts as someone using the rest.
    <div
      className={`${styles.restPanel} ${calm ? styles.restCalm : ''}`}
      onPointerDownCapture={onTouch}
      onClickCapture={onTouch}
    >
      {effortFor ? <EffortAsk name={effortFor} onEffort={onEffort} cooling={cooling} /> : null}
      {/* One element structure, calm or not: the same wrapper, the same ring, the same controls
          in the same places. Folding or opening the logger only restyles them, so a focused −15,
          +15 or Skip stays focused (and is not remade) when the rest takes or gives back the
          screen. In the calm layout the wrapper is `display: contents`. */}
      <div className={calm ? styles.restStage : styles.restRow}>
        <Saans
          key={anchor}
          size={calm ? 'hero' : 'compact'}
          remaining={remaining}
          total={total}
          sinceStart={sinceStart}
        />
        {calm && !effortFor && line ? (
          <div className={styles.restWords}>
            {kicker ? <p className={`${styles.restKicker} num`}>{kicker}</p> : null}
            <p className={styles.restLine}>{line}</p>
          </div>
        ) : null}
        {controls}
      </div>
    </div>
  )
}

function EditSet({
  set,
  units,
  onClose,
  onDeleted,
}: {
  set: SetLog
  units: Units
  onClose: () => void
  onDeleted: () => void
}) {
  const e = exercise(set.exerciseId)
  const [kg, setKg] = useState(set.kg)
  const [value, setValue] = useState(e.load === 'time' ? (set.sec ?? 0) : (set.reps ?? 0))
  const [pad, setPad] = useState<null | 'kg' | 'value'>(null)
  const step = loadStep(e, units)
  return (
    <Sheet open onClose={onClose} title="Set badlo">
      <div className={styles.sheetStack}>
        {e.load !== 'reps' || (kg ?? 0) > 0 ? (
          <Stepper
            label="Weight"
            display={String(toDisplayWeight(kg ?? 0, units))}
            unit={unitOf(e, units).shown}
            spokenUnit={unitOf(e, units).spoken}
            onStep={(dir) => {
              setKg(Math.min(LIMITS.kg, Math.max(0, (kg ?? 0) + dir * step)))
            }}
            onEdit={() => {
              setPad('kg')
            }}
          />
        ) : null}
        <Stepper
          label={e.load === 'time' ? 'Seconds' : 'Reps'}
          display={String(value)}
          unit={e.load === 'time' ? 'sec' : 'reps'}
          onStep={(dir) => {
            setValue(
              Math.min(
                e.load === 'time' ? 3600 : 200,
                Math.max(0, value + dir * (e.load === 'time' ? 5 : 1)),
              ),
            )
          }}
          onEdit={() => {
            setPad('value')
          }}
        />
        <Button
          size="lg"
          block
          onClick={() => {
            void updateSet(
              set.id,
              e.load === 'time' ? { kg, sec: value } : { kg, reps: value },
            ).then(onClose)
          }}
        >
          Save karo
        </Button>
        <Button
          variant="danger"
          block
          onClick={() => {
            onDeleted()
            void deleteSet(set.id).then(onClose)
          }}
        >
          <Icon name="trash" size={18} /> Delete set
        </Button>
        <Keypad
          open={pad === 'kg'}
          title="Weight"
          unit={unitOf(e, units).shown}
          spokenUnit={unitOf(e, units).spoken}
          initial={toDisplayWeight(kg ?? 0, units)}
          decimals
          max={units === 'metric' ? 1000 : 2200}
          onClose={() => {
            setPad(null)
          }}
          onDone={(n) => {
            setKg(weightFromInput(n, kg, units))
            setPad(null)
          }}
        />
        <Keypad
          open={pad === 'value'}
          title={e.load === 'time' ? 'Seconds' : 'Reps'}
          unit={e.load === 'time' ? 'sec' : 'reps'}
          initial={value}
          decimals={false}
          max={e.load === 'time' ? 3600 : 200}
          onClose={() => {
            setPad(null)
          }}
          onDone={(n) => {
            setValue(Math.round(n))
            setPad(null)
          }}
        />
      </div>
    </Sheet>
  )
}
