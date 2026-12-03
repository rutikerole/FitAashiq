import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useApp } from '../../../app/context.ts'
import { reasonOf } from '../../../app/errors.ts'
import { navigate } from '../../../app/router.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import { cautionJoints, exercise } from '../../../core/engine/candidates.ts'
import { contextFrom } from '../../../core/engine/context.ts'
import { SPLIT_LABEL } from '../../../core/engine/explain.ts'
import { generalWarmup, prescribe } from '../../../core/engine/prescribe.ts'
import {
  blockPosition,
  plannedMinutes,
  type PlannedExercise,
} from '../../../core/engine/session.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { supersetTag } from '../../../core/engine/superset.ts'
import type { RegionId, Slot } from '../../../core/types.ts'
import {
  rebuildPlan,
  setSlotExercise,
  startManualDeload,
  WorkoutRunningError,
} from '../../../db/repo.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Header, Kicker, Screen, Section } from '../../../ui/components/Layout.tsx'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { useReducedMotion } from '../../../platform/motion.ts'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { AlternativesSheet } from '../components/AlternativesSheet.tsx'
import { useStats } from '../hooks.ts'
import { rxLabel } from '../labels.ts'
import styles from './Plan.module.css'

/** Sessions at the current level before a level-up is offered (RESEARCH §A: <6 mo, 6 mo–2 y). */
const LEVEL_UP_AFTER = { beginner: 36, intermediate: 200 } as const // ~3 months; ~2 years

export function PlanScreen() {
  const { plan, profile, active } = useApp()
  const stats = useStats()
  const toast = useToast()
  const [editing, setEditing] = useState<Slot | null>(null)
  const [confirmDeload, setConfirmDeload] = useState(false)
  const [levelling, setLevelling] = useState(false)
  // Days the person opened or closed; the rest follow "only the next day is open".
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map())
  if (!plan || !profile) return null
  const ctx = contextFrom(profile)
  const pos = blockPosition(plan, stats?.planDone ?? 0)
  const canLevelUp =
    profile.experience !== 'advanced' &&
    (stats?.done.filter((x) => x.startedAt >= (profile.levelSince ?? profile.createdAt)).length ??
      0) >= LEVEL_UP_AFTER[profile.experience] &&
    !plan.modes.conservative &&
    active === undefined

  return (
    <Screen label="Your plan">
      <Header
        title="Tumhara plan"
        right={
          <Button
            variant="secondary"
            onClick={() => {
              navigate('/plan/why')
            }}
          >
            Kyun?
          </Button>
        }
      />
      <Card className={styles.blockCard}>
        <Kicker>{SPLIT_LABEL[plan.split]}</Kicker>
        <p className={styles.block}>
          {pos.deload
            ? 'Deload week'
            : `Week ${String(pos.week + 1)} of ${String(plan.loadingWeeks)}`}
          <span className={styles.blockSub}> · block {pos.block + 1}</span>
        </p>
        <ol className={styles.weeks} aria-label="Weeks in this block">
          {Array.from({ length: plan.loadingWeeks + 1 }, (_, i) => (
            <li
              key={i}
              className={`${styles.week} ${i < pos.week ? styles.weekDone : ''} ${i === pos.week ? styles.weekNow : ''} ${i === plan.loadingWeeks ? styles.weekDeload : ''}`}
            >
              <span className="visually-hidden">
                {i === plan.loadingWeeks ? 'Deload week' : `Week ${String(i + 1)}`}
              </span>
            </li>
          ))}
        </ol>
        <p className={styles.hint}>Koi bhi exercise badlo: wahi muscle, wahi balance.</p>
      </Card>

      <div className={styles.days}>
        {plan.days.map((day, di) => {
          const items: PlannedExercise[] = day.slots.map((slot) => {
            const e = exercise(slot.exerciseId)
            return {
              slotId: slot.id,
              region: slot.region,
              role: slot.role,
              exerciseId: slot.exerciseId,
              ...(slot.pair ? { superset: slot.pair } : {}),
              prescription: prescribe(e, slot.role, slot.sets, {
                goal: plan.goal,
                experience: plan.experience,
                modes: plan.modes,
                week: pos.week,
                deload: pos.deload,
                sessionMinutes: plan.sessionMinutes,
                caution: cautionJoints(e, ctx.injuries).length > 0,
              }),
            }
          })
          // Timed exactly as Home times the next workout: the generator's minutes plus warm-up.
          const minutes = Math.round(
            plannedMinutes(items, plan.goal, plan.sessionMinutes) +
              generalWarmup(plan.sessionMinutes, plan.modes.older),
          )
          const heat: Partial<Record<RegionId, number>> = {}
          for (const s of day.slots)
            heat[s.region] = Math.min(1, (heat[s.region] ?? 0) + s.sets / 3)
          const next = stats !== undefined && di === pos.dayIndex
          return (
            <DayCard
              key={day.id}
              name={DAY_NAMES[day.kind]}
              meta={`${String(day.slots.length)} ex · ~${String(minutes)} min`}
              heat={heat}
              next={next}
              // Only the next day is open until the person opens or closes one.
              open={toggled.get(day.id) ?? next}
              onToggle={(open) => {
                setToggled((t) => new Map(t).set(day.id, open))
              }}
            >
              <ul className={styles.slots}>
                {day.slots.map((slot, i) => {
                  const e = exercise(slot.exerciseId)
                  const rx = items[i]?.prescription
                  return (
                    <li key={slot.id}>
                      <button
                        type="button"
                        className={`${styles.slot} ${slot.pair ? styles.paired : ''}`}
                        onClick={() => {
                          setEditing(slot)
                        }}
                      >
                        <span className={styles.slotText}>
                          <span className={styles.region}>
                            {regionInfo(slot.region).label}
                            {slot.pair ? (
                              <span className={styles.pairTag}>
                                {' '}
                                · Superset{' '}
                                {supersetTag(
                                  day.slots.map((x) => ({ slotId: x.id, superset: x.pair })),
                                  slot.id,
                                )}
                              </span>
                            ) : null}
                          </span>
                          <span className={styles.name}>{e.name}</span>
                          {rx ? <span className={styles.rx}>{rxLabel(rx)}</span> : null}
                        </span>
                        <Icon name="swap" size={20} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </DayCard>
          )
        })}
      </div>

      <Section title="Aage ka raasta">
        <Card>
          <p className={styles.road}>
            {profile.experience === 'beginner'
              ? 'Abhi: simple, stable lifts se base ban raha hai. Lagbhag 3 mahine regular training ke baad level up: zyada volume, aur 4 din pe Upper/Lower split.'
              : profile.experience === 'intermediate'
                ? 'Abhi: zyada volume, bhaari compounds, smart blocks. Lagbhag 2 saal ki consistency ke baad: advanced blocks, aur 5–6 din pe Push/Pull/Legs.'
                : 'Tum ladder ke top pe ho. Ab progress block by block aata hai: chhote jumps, imaandaar deloads.'}
          </p>
          {canLevelUp ? (
            <Button
              variant="gold"
              block
              disabled={levelling}
              onClick={() => {
                if (levelling) return // a double tap levels up once
                setLevelling(true)
                const experience = profile.experience === 'beginner' ? 'intermediate' : 'advanced'
                void rebuildPlan({ ...profile, experience }).then(
                  () => {
                    setLevelling(false)
                    toast('Level up! Naya plan, wahi pyaar.', 'gold')
                  },
                  (e: unknown) => {
                    setLevelling(false)
                    toast(`Level up nahi hua (${reasonOf(e)}). Please try again.`, 'plain')
                  },
                )
              }}
            >
              Plan level up karo
            </Button>
          ) : null}
        </Card>
      </Section>

      <div className={styles.actions}>
        <Button
          variant="secondary"
          block
          onClick={() => {
            setConfirmDeload(true)
          }}
          disabled={pos.deload || active !== undefined}
        >
          Body ko break chahiye: deload now
        </Button>
        {active !== undefined ? (
          <p className={styles.hint}>
            Workout chal raha hai: finish karo, phir deload ya plan rebuild yahan se.
          </p>
        ) : null}
        <Button
          variant="ghost"
          block
          disabled={active !== undefined}
          onClick={() => {
            navigate('/onboarding')
          }}
        >
          Update my details & rebuild plan
        </Button>
      </div>

      {editing ? (
        <AlternativesSheet
          open
          onClose={() => {
            setEditing(null)
          }}
          region={editing.region}
          role={editing.role}
          ctx={ctx}
          currentId={editing.exerciseId}
          // Never offer what another slot of the same day already has: the day would list it
          // twice and the workout would quietly run something else.
          exclude={(
            plan.days.find((day) => day.slots.some((s) => s.id === editing.id))?.slots ?? []
          )
            .filter((s) => s.id !== editing.id)
            .map((s) => s.exerciseId)}
          scopes={['always']}
          onPick={(id) => {
            void setSlotExercise(plan.id, editing.id, id).then(
              () => {
                toast(`Swapped to ${exercise(id).name}`, 'plain')
              },
              (e: unknown) => {
                toast(`Swap nahi hua (${reasonOf(e)}). Please try again.`, 'plain')
              },
            )
          }}
        />
      ) : null}
      <Sheet
        open={confirmDeload}
        onClose={() => {
          setConfirmDeload(false)
        }}
        title="Deload now?"
      >
        <div className={styles.actions}>
          <p className={styles.hint}>
            Your next {plan.days.length} workouts become lighter: half the sets, a bit less weight,
            easy reps. Then a fresh block starts. Rest week hai, breakup nahi.
          </p>
          <Button
            size="lg"
            block
            onClick={() => {
              void startManualDeload(plan.id).then(
                () => {
                  setConfirmDeload(false)
                  toast('Deload on. Recover karo, wapas aao stronger.')
                },
                (e: unknown) => {
                  setConfirmDeload(false)
                  toast(
                    e instanceof WorkoutRunningError
                      ? 'Workout chal raha hai: pehle use finish karo, phir deload.'
                      : `Deload shuru nahi hua (${reasonOf(e)}). Please try again.`,
                    'plain',
                  )
                },
              )
            }}
          >
            Haan, deload karo
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}

/** How long a closing day's list takes to fade before it is hidden (Plan.module.css `dayOut`). */
const CLOSE_MS = 180

/**
 * One plan day as a card (v2 P3): a header row (name, "8 ex · ~68 min", a mini heat map, NEXT)
 * that opens and closes the day's exercises. The list stays in the page while closed (hidden), so
 * every swap button and its sheet work exactly as before; it fades and slides in on open and out
 * on close (transform and opacity only), and simply appears or goes under reduced motion. While it
 * fades out it is inert: a tap on a swap button in those 180 ms does nothing.
 */
function DayCard({
  name,
  meta,
  heat,
  next,
  open,
  onToggle,
  children,
}: {
  name: string
  meta: string
  heat: Partial<Record<RegionId, number>>
  next: boolean
  open: boolean
  onToggle: (open: boolean) => void
  children: ReactNode
}) {
  const id = useId()
  const calm = useReducedMotion()
  // A closing list stays visible for its fade, then is hidden.
  const [closing, setClosing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )
  const toggle = () => {
    clearTimeout(timer.current)
    if (open && !calm) {
      setClosing(true)
      timer.current = setTimeout(() => {
        setClosing(false)
      }, CLOSE_MS)
    } else setClosing(false)
    onToggle(!open)
  }
  const state = open ? 'open' : closing ? 'closing' : 'closed'
  return (
    <section className={styles.day} data-next={next || undefined} aria-labelledby={`${id}-name`}>
      <h2 className={styles.dayTitle}>
        <button
          type="button"
          className={styles.dayHead}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          onClick={toggle}
        >
          <span className={styles.dayText}>
            <span id={`${id}-name`} className={styles.dayName}>
              {name}
            </span>
            <span className={`${styles.dayMeta} num`}>
              <span className="visually-hidden">, </span>
              {meta}
            </span>
            {/* Shown beside the name (CSS grid), read after the count and time. */}
            {next ? (
              <span className={`${styles.next} ${styles.dayNext}`}>
                <span className="visually-hidden">, </span>
                Next
              </span>
            ) : null}
          </span>
          {/* Decorative here: the open list names every muscle the day trains. */}
          <span className={styles.dayMap} aria-hidden="true">
            <MuscleMap heat={heat} size="sm" view="both" label={`Muscles in ${name}`} />
          </span>
          <span className={styles.dayChevron} aria-hidden="true">
            <Icon name="next" size={18} />
          </span>
        </button>
      </h2>
      <div
        id={`${id}-list`}
        className={styles.dayBody}
        data-state={state}
        hidden={state === 'closed'}
        // Fading out, it is still painted but already closed: nothing in it can be tapped,
        // focused or read until the day opens again.
        inert={state === 'closing'}
      >
        {children}
      </div>
    </section>
  )
}
