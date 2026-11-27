import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLine, useCopyPicker } from '../../../app/useCopy.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import { exercise } from '../../../core/engine/candidates.ts'
import { contextFrom, equipmentFor, type EngineContext } from '../../../core/engine/context.ts'
import { explainTarget } from '../../../core/engine/explain.ts'
import { loadStep } from '../../../core/engine/progression.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { platesPerSide, warmups } from '../../../core/plates.ts'
import type { PR } from '../../../core/stats/pr.ts'
import { regionSets } from '../../../core/stats/volume.ts'
import {
  EFFORT_RIR,
  type Effort,
  type ExerciseDef,
  type RegionId,
  type SetLog,
} from '../../../core/types.ts'
import {
  formatWeight,
  fromDisplayWeight,
  toDisplayWeight,
  type Units,
} from '../../../core/units.ts'
import { db, type SessionItem, type SessionRow } from '../../../db/db.ts'
import {
  addExtraSet,
  deleteSet,
  discardSession,
  finishSession,
  logSet,
  setEffort,
  setRest,
  setSlotExercise,
  swapInSession,
  updateSet,
} from '../../../db/repo.ts'
import { haptic } from '../../../platform/haptics.ts'
import { chime } from '../../../platform/sound.ts'
import { useWakeLock } from '../../../platform/wakeLock.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Stepper } from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Keypad } from '../../../ui/components/Keypad.tsx'
import { LoveLine } from '../../../ui/components/Layout.tsx'
import { Ring } from '../../../ui/components/Ring.tsx'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { AlternativesSheet } from '../components/AlternativesSheet.tsx'
import { ExerciseSheet } from '../components/ExerciseSheet.tsx'
import { PRCelebration } from '../components/PRCelebration.tsx'
import { formatClock, useNow } from '../hooks.ts'
import { rxLabel } from '../labels.ts'
import styles from './Workout.module.css'

interface Values {
  kg: number | null
  value: number
}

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

export function Workout({ session }: { session: SessionRow }) {
  const { plan, profile, settings } = useApp()
  const units = settings.units
  const toast = useToast()
  const pick = useCopyPicker()
  const sets = useLiveQuery(
    () => db.sets.where('sessionId').equals(session.id).toArray(),
    [session.id],
    [],
  )
  const [focus, setFocus] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<string, Values>>({})
  const [pad, setPad] = useState<null | 'kg' | 'value'>(null)
  const [sheet, setSheet] = useState<
    | null
    | { kind: 'info' | 'swap' | 'why'; slotId: string }
    | { kind: 'edit'; set: SetLog }
    | { kind: 'finish' }
  >(null)
  const [effortSlot, setEffortSlot] = useState<string | null>(null)
  const [celebration, setCelebration] = useState<null | {
    value: string
    delta: string | null
    name: string
    line: string | null
  }>(null)
  const [restTotal, setRestTotal] = useState(90_000)
  const prCount = useRef(0)
  const celebrated = useRef(new Set<string>())
  const busy = useRef(false)
  useWakeLock(true)
  const resting = session.restEndsAt !== null
  const now = useNow(resting ? 250 : 1000)
  const startLine = useCopyLine(sets.length === 0 ? 'workout_start' : null)
  const restLine = useCopyLine(resting ? 'rest_timer' : null, {}, String(session.restEndsAt ?? ''))

  // End of rest: buzz and chime once, then count overtime.
  const chimedFor = useRef<number | null>(null)
  const remaining = session.restEndsAt === null ? 0 : session.restEndsAt - now
  useEffect(() => {
    if (session.restEndsAt !== null && remaining <= 0 && chimedFor.current !== session.restEndsAt) {
      chimedFor.current = session.restEndsAt
      haptic('timer')
      chime()
    }
  }, [remaining, session.restEndsAt])

  const work = (slotId: string) =>
    sets.filter((s) => s.slotId === slotId && s.kind === 'work').sort((a, b) => a.order - b.order)
  const planned = (item: SessionItem) => Math.max(1, item.prescription.sets + item.extraSets)
  const firstOpen = session.items.find((i) => work(i.slotId).length < planned(i))
  const current =
    session.items.find((i) => i.slotId === focus && work(i.slotId).length < planned(i)) ?? firstOpen
  const loggedCount = sets.filter((s) => s.kind === 'work').length

  // The header map lights up as you train: this session's sets against a per-session share.
  const lastSet = sets.reduce<SetLog | undefined>(
    (a, b) => (!a || b.doneAt > a.doneAt ? b : a),
    undefined,
  )
  const sessionHeat = useMemo(() => {
    const load = regionSets(sets)
    const out: Partial<Record<RegionId, number>> = {}
    for (const [r, v] of Object.entries(load) as [RegionId, number][]) {
      const weekly = plan?.targets[r] ?? 4
      out[r] = v / Math.max(1, weekly / Math.max(1, plan?.daysPerWeek ?? 3))
    }
    return out
  }, [sets, plan])
  const justTrained = useMemo<RegionId[]>(
    () => (lastSet ? (Object.keys(exercise(lastSet.exerciseId).targets) as RegionId[]) : []),
    [lastSet],
  )

  const ctx: EngineContext | null = profile
    ? session.atHome
      ? {
          ...contextFrom(profile),
          base: session.atHome,
          equipment: equipmentFor(session.atHome, profile.extras),
        }
      : contextFrom(profile)
    : null

  const valuesFor = useCallback(
    (item: SessionItem): Values => {
      const done = sets
        .filter((s) => s.slotId === item.slotId && s.kind === 'work')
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

  async function onSetDone() {
    if (!current || busy.current) return
    busy.current = true
    try {
      const e = exercise(current.exerciseId)
      const v = valuesFor(current)
      const values =
        e.load === 'time'
          ? { kg: v.kg, reps: null, sec: Math.round(v.value), rir: null }
          : {
              kg: e.load === 'weight' ? v.kg : v.kg && v.kg > 0 ? v.kg : null,
              reps: Math.round(v.value),
              sec: null,
              rir: null,
            }
      const { pr } = await logSet(session, current, values, 'work')
      haptic(pr && !celebrated.current.has(e.id) ? 'pr' : 'success')
      const doneNow = work(current.slotId).length + 1
      const lastOfExercise = doneNow >= planned(current)
      const sessionDone =
        lastOfExercise &&
        session.items.every(
          (i) => i.slotId === current.slotId || work(i.slotId).length >= planned(i),
        )
      setDraft((d) => {
        const { [current.slotId]: _drop, ...rest } = d
        return rest
      })
      if (!sessionDone) {
        const ms = current.prescription.restSec * 1000
        setRestTotal(ms)
        await setRest(session.id, Date.now() + ms, current.prescription.restSec)
      }
      if (lastOfExercise) {
        setEffortSlot(current.slotId)
        setFocus(null)
        const line = await pick('last_set', { exercise: e.name })
        if (line && !pr) toast(line)
      }
      // One celebration per exercise per session: three sets at a new best are one PR, not three.
      if (pr && !celebrated.current.has(e.id)) {
        celebrated.current.add(e.id)
        await celebrate(pr, e)
      }
    } finally {
      busy.current = false
    }
  }

  async function celebrate(pr: PR, e: ExerciseDef) {
    const value =
      pr.kind === 'time'
        ? `${String(pr.value)} s`
        : pr.kind === 'reps' || pr.kind === 'reps_at_weight'
          ? `${String(pr.value)} reps`
          : formatWeight(pr.value, units)
    const delta =
      pr.kind === 'weight' || pr.kind === 'e1rm'
        ? `+${formatWeight(pr.value - pr.previous, units)}${pr.kind === 'e1rm' ? ' est. 1RM' : ''}`
        : `+${String(pr.value - pr.previous)} ${pr.kind === 'time' ? 's' : 'reps'}`
    prCount.current += 1
    const line = await pick('new_pr', { exercise: e.name })
    if (prCount.current === 1) setCelebration({ value, delta, name: e.name, line })
    else toast(`Naya PR: ${e.name} · ${value}`, 'gold')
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
        </div>
        <MuscleMap
          heat={sessionHeat}
          size="sm"
          highlight={justTrained}
          label="Muscles trained so far today"
        />
        <Button
          variant="secondary"
          onClick={() => {
            setSheet({ kind: 'finish' })
          }}
        >
          Finish
        </Button>
      </header>

      <main className={styles.list} aria-label="Exercises">
        <LoveLine text={startLine} />
        {session.items.map((item, idx) => {
          const e = exercise(item.exerciseId)
          const done = work(item.slotId)
          const total = planned(item)
          const isCurrent = current?.slotId === item.slotId
          const v = valuesFor(item)
          const step = loadStep(e, units)
          const warm =
            done.length === 0 &&
            e.load === 'weight' &&
            item.target.rule !== 'calibrate' &&
            (v.kg ?? 0) >= 20 &&
            v.kg !== null &&
            (item.prescription.type === 'heavy' || item.prescription.type === 'compound')
              ? warmups(v.kg, item.prescription.type, units, e.equipment.includes('barbell'), step)
              : []
          return (
            <section
              key={item.slotId}
              className={`${styles.card} ${isCurrent ? styles.cardNow : ''} ${done.length >= total ? styles.cardDone : ''}`}
              aria-label={e.name}
            >
              <div className={styles.cardHead}>
                <button
                  type="button"
                  className={styles.nameBtn}
                  onClick={() => {
                    setSheet({ kind: 'info', slotId: item.slotId })
                  }}
                >
                  <span className={styles.region}>
                    {String(idx + 1).padStart(2, '0')} · {regionInfo(item.region).label}
                  </span>
                  <span className={styles.name}>{e.name}</span>
                </button>
                <button
                  type="button"
                  className={styles.why}
                  onClick={() => {
                    setSheet({ kind: 'why', slotId: item.slotId })
                  }}
                  aria-label={`Why this target for ${e.name}`}
                >
                  Kyun?
                </button>
              </div>
              <p className={styles.rx}>{rxLabel({ ...item.prescription, sets: total })}</p>
              {warm.length > 0 ? (
                <p className={styles.warm}>
                  Warm-up:{' '}
                  {warm
                    .map((w) => `${String(toDisplayWeight(w.kg, units))}×${String(w.reps)}`)
                    .join(' · ')}
                </p>
              ) : null}
              <ol className={styles.sets}>
                {Array.from({ length: total }, (_, i) => {
                  const s = done[i]
                  const label = s
                    ? setText(s, e, units)
                    : `${v.kg !== null && e.load !== 'reps' ? `${String(toDisplayWeight(v.kg, units))} × ` : ''}${String(Math.round(v.value))}${e.load === 'time' ? ' s' : ''}`
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        className={`${styles.set} ${s ? styles.setDone : ''} ${!s && isCurrent && i === done.length ? styles.setNow : ''}`}
                        onClick={() => {
                          if (s) setSheet({ kind: 'edit', set: s })
                          else setFocus(item.slotId)
                        }}
                        aria-label={
                          s
                            ? `Set ${String(i + 1)} done: ${label}. Tap to edit`
                            : `Set ${String(i + 1)}: ${label}`
                        }
                      >
                        <span className={styles.setNo}>
                          {s ? <Icon name="check" size={16} /> : i + 1}
                        </span>
                        <span className={`${styles.setVal} num`}>{label}</span>
                        {s && s.rir !== null ? (
                          <span className={styles.rir}>RIR {s.rir}</span>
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
                  onClick={() => void addExtraSet(session.id, item.slotId, 1)}
                >
                  <Icon name="plus" size={16} /> Set
                </button>
                {total > done.length && total > 1 ? (
                  <button
                    type="button"
                    className={styles.tool}
                    onClick={() => void addExtraSet(session.id, item.slotId, -1)}
                  >
                    <Icon name="minus" size={16} /> Set
                  </button>
                ) : null}
                {session.effort[item.slotId] ? (
                  <span className={styles.effortTag}>
                    {EFFORTS.find((x) => x.value === session.effort[item.slotId])?.label}
                  </span>
                ) : null}
              </div>
            </section>
          )
        })}
      </main>

      <div className={styles.dock}>
        {resting ? (
          <RestPanel
            remaining={remaining}
            total={restTotal}
            line={restLine}
            next={
              current
                ? `${exercise(current.exerciseId).name} · set ${String(work(current.slotId).length + 1)}`
                : null
            }
            effortFor={
              effortSlot && !session.effort[effortSlot]
                ? exercise(session.items.find((i) => i.slotId === effortSlot)?.exerciseId ?? '')
                    .name
                : null
            }
            onEffort={(eff) => {
              if (!effortSlot) return
              void setEffort(session.id, effortSlot, eff)
              // Also record RIR on the exercise's last set, so progression can use it.
              const last = work(effortSlot).pop()
              if (last) void updateSet(last.id, { rir: EFFORT_RIR[eff] })
              setEffortSlot(null)
            }}
            onAdjust={(sec) => {
              if (session.restEndsAt === null) return
              setRestTotal((t) => Math.max(5000, t + sec * 1000))
              void setRest(session.id, Math.max(Date.now(), session.restEndsAt + sec * 1000), sec)
            }}
            onSkip={() => void setRest(session.id, null)}
          />
        ) : current ? (
          <SetPanel
            item={current}
            values={valuesFor(current)}
            setNo={work(current.slotId).length + 1}
            total={planned(current)}
            units={units}
            onChange={(v) => {
              setDraft((d) => ({ ...d, [current.slotId]: v }))
            }}
            onPad={setPad}
            onDone={() => void onSetDone()}
          />
        ) : (
          <div className={styles.finishPanel}>
            <p className={styles.finishText}>Sab sets ho gaye. Ab date khatam karte hain?</p>
            <Button
              size="hero"
              block
              onClick={() => {
                setSheet({ kind: 'finish' })
              }}
            >
              Workout poora karo
            </Button>
          </div>
        )}
      </div>

      {current ? (
        <>
          <Keypad
            open={pad === 'kg'}
            title={exercise(current.exerciseId).load === 'reps' ? 'Added weight' : 'Weight'}
            unit={units === 'metric' ? 'kg' : 'lb'}
            initial={toDisplayWeight(valuesFor(current).kg ?? 0, units)}
            decimals
            max={units === 'metric' ? 1000 : 2200}
            onClose={() => {
              setPad(null)
            }}
            onDone={(n) => {
              setDraft((d) => ({
                ...d,
                [current.slotId]: { ...valuesFor(current), kg: fromDisplayWeight(n, units) },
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
          scopes={['today', 'always']}
          onPick={(id, scope) => {
            setDraft((d) => {
              const { [infoItem.slotId]: _drop, ...rest } = d
              return rest
            })
            void swapInSession(session, plan, infoItem.slotId, id, units).then(async () => {
              if (scope === 'always') await setSlotExercise(plan.id, infoItem.slotId, id)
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
        />
      ) : null}
      <Sheet
        open={sheet?.kind === 'finish'}
        onClose={() => {
          setSheet(null)
        }}
        title={loggedCount > 0 ? 'Aaj ki date poori?' : 'Workout discard karein?'}
      >
        <div className={styles.sheetStack}>
          <p className={styles.whyText}>
            {loggedCount > 0
              ? `${String(loggedCount)} sets save ho jayenge.${firstOpen ? ' Unfinished sets are simply skipped — no penalty.' : ''}`
              : 'No sets logged yet, so there is nothing to save.'}
          </p>
          {loggedCount > 0 ? (
            <Button
              size="hero"
              block
              onClick={() => {
                void finishSession(session.id).then(() => {
                  haptic('success')
                  navigate(`/summary/${session.id}`, { replace: true })
                })
              }}
            >
              Haan, finish karo
            </Button>
          ) : null}
          <Button
            variant={loggedCount > 0 ? 'danger' : 'primary'}
            size="lg"
            block
            onClick={() => {
              void discardSession(session.id).then(() => {
                navigate('/', { replace: true })
              })
            }}
          >
            {loggedCount > 0 ? 'Discard everything' : 'Haan, discard'}
          </Button>
          <Button
            variant="ghost"
            block
            onClick={() => {
              setSheet(null)
            }}
          >
            Abhi nahi
          </Button>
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

function setText(s: SetLog, e: ExerciseDef, units: Units): string {
  if (e.load === 'time')
    return `${s.kg ? `${String(toDisplayWeight(s.kg, units))} × ` : ''}${String(s.sec ?? 0)} s`
  if (e.load === 'reps')
    return `${String(s.reps ?? 0)} reps${s.kg ? ` +${String(toDisplayWeight(s.kg, units))}` : ''}`
  return `${String(toDisplayWeight(s.kg ?? 0, units))} × ${String(s.reps ?? 0)}`
}

function SetPanel({
  item,
  values,
  setNo,
  total,
  units,
  onChange,
  onPad,
  onDone,
}: {
  item: SessionItem
  values: Values
  setNo: number
  total: number
  units: Units
  onChange: (v: Values) => void
  onPad: (which: 'kg' | 'value') => void
  onDone: () => void
}) {
  const e = exercise(item.exerciseId)
  const step = loadStep(e, units)
  const unit = units === 'metric' ? 'kg' : 'lb'
  const plates =
    e.equipment.includes('barbell') && values.kg !== null ? platesPerSide(values.kg, units) : null
  const showKg = e.load === 'weight' || (e.load === 'time' && values.kg !== null)
  return (
    <div className={styles.setPanel}>
      <p className={styles.panelHead}>
        <span className={styles.panelName}>{e.name}</span>
        <span className="num">
          Set {setNo} of {total}
        </span>
      </p>
      <div className={showKg ? styles.steppers : styles.stepperOne}>
        {showKg ? (
          <Stepper
            label="Weight"
            display={values.kg === null ? '—' : String(toDisplayWeight(values.kg, units))}
            unit={unit}
            onStep={(dir) => {
              onChange({ ...values, kg: Math.max(0, (values.kg ?? 0) + dir * step) })
            }}
            onEdit={() => {
              onPad('kg')
            }}
          />
        ) : null}
        <Stepper
          label={e.load === 'time' ? 'Seconds' : 'Reps'}
          display={String(Math.round(values.value))}
          unit={e.load === 'time' ? 'sec' : 'reps'}
          onStep={(dir) => {
            onChange({
              ...values,
              value: Math.max(0, values.value + dir * (e.load === 'time' ? 5 : 1)),
            })
          }}
          onEdit={() => {
            onPad('value')
          }}
        />
      </div>
      {plates ? (
        <p className={styles.plates}>
          {plates.length === 0 ? 'Empty bar' : `Per side: ${plates.join(' + ')}`}
        </p>
      ) : item.target.rule === 'calibrate' && e.load !== 'reps' ? (
        <p className={styles.plates}>Pehli baar: start light, we calibrate from here.</p>
      ) : null}
      <Button
        size="hero"
        block
        onClick={onDone}
        disabled={showKg && e.load === 'weight' && values.kg === null}
      >
        <Icon name="check" /> Set done
      </Button>
    </div>
  )
}

function RestPanel({
  remaining,
  total,
  line,
  next,
  effortFor,
  onEffort,
  onAdjust,
  onSkip,
}: {
  remaining: number
  total: number
  line: string | null
  next: string | null
  effortFor: string | null
  onEffort: (e: Effort) => void
  onAdjust: (sec: number) => void
  onSkip: () => void
}) {
  const over = remaining <= 0
  return (
    <div className={styles.restPanel}>
      {effortFor ? (
        <div className={styles.effort}>
          <p className={styles.effortQ}>{effortFor} kaisa laga?</p>
          <div className={styles.effortRow} role="group" aria-label="How hard was it">
            {EFFORTS.map((x) => (
              <button
                key={x.value}
                type="button"
                className={styles.effortBtn}
                onClick={() => {
                  onEffort(x.value)
                }}
              >
                {x.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <LoveLine text={line} />
      )}
      <div className={styles.restRow}>
        <button
          type="button"
          className={styles.adjust}
          onClick={() => {
            onAdjust(-15)
          }}
          aria-label="Rest 15 seconds less"
        >
          −15
        </button>
        <div className={`${styles.ring} ${over ? styles.ringOver : ''}`}>
          <Ring
            value={over ? 1 : remaining / total}
            size={112}
            stroke={7}
            color={over ? 'var(--gold)' : 'var(--accent)'}
          />
          <div className={styles.ringText} role="timer" aria-live="off">
            <span className={`${styles.clock} num`}>
              {over ? '+' : ''}
              {formatClock(Math.abs(remaining))}
            </span>
            <span className={styles.ringLabel}>{over ? 'Chalo!' : 'Rest'}</span>
          </div>
        </div>
        <button
          type="button"
          className={styles.adjust}
          onClick={() => {
            onAdjust(15)
          }}
          aria-label="Rest 15 seconds more"
        >
          +15
        </button>
      </div>
      {next ? <p className={styles.next}>Next: {next}</p> : null}
      <Button size="lg" variant={over ? 'primary' : 'secondary'} block onClick={onSkip}>
        {over ? 'Next set' : 'Rest skip karo'}
      </Button>
    </div>
  )
}

function EditSet({ set, units, onClose }: { set: SetLog; units: Units; onClose: () => void }) {
  const e = exercise(set.exerciseId)
  const [kg, setKg] = useState(set.kg)
  const [value, setValue] = useState(e.load === 'time' ? (set.sec ?? 0) : (set.reps ?? 0))
  const [pad, setPad] = useState<null | 'kg' | 'value'>(null)
  const step = loadStep(e, units)
  return (
    <Sheet open onClose={onClose} title="Edit set">
      <div className={styles.sheetStack}>
        {e.load !== 'reps' || (kg ?? 0) > 0 ? (
          <Stepper
            label="Weight"
            display={String(toDisplayWeight(kg ?? 0, units))}
            unit={units === 'metric' ? 'kg' : 'lb'}
            onStep={(dir) => {
              setKg(Math.max(0, (kg ?? 0) + dir * step))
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
            setValue(Math.max(0, value + dir))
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
          Save
        </Button>
        <Button variant="danger" block onClick={() => void deleteSet(set.id).then(onClose)}>
          <Icon name="trash" size={18} /> Delete set
        </Button>
        <Keypad
          open={pad === 'kg'}
          title="Weight"
          unit={units === 'metric' ? 'kg' : 'lb'}
          initial={toDisplayWeight(kg ?? 0, units)}
          decimals
          max={units === 'metric' ? 1000 : 2200}
          onClose={() => {
            setPad(null)
          }}
          onDone={(n) => {
            setKg(fromDisplayWeight(n, units))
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
