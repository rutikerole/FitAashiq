import { useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { reasonOf } from '../../../app/errors.ts'
import { navigate } from '../../../app/router.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import { cautionJoints, exercise } from '../../../core/engine/candidates.ts'
import { contextFrom } from '../../../core/engine/context.ts'
import { SPLIT_LABEL } from '../../../core/engine/explain.ts'
import { prescribe } from '../../../core/engine/prescribe.ts'
import { blockPosition } from '../../../core/engine/session.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { supersetTag } from '../../../core/engine/superset.ts'
import type { Slot } from '../../../core/types.ts'
import {
  rebuildPlan,
  setSlotExercise,
  startManualDeload,
  WorkoutRunningError,
} from '../../../db/repo.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Header, Kicker, Screen, Section } from '../../../ui/components/Layout.tsx'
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
        <p className={styles.hint}>
          Tap any exercise to swap it. Every option trains the same muscle region, so the plan stays
          balanced.
        </p>
      </Card>

      {plan.days.map((day, di) => (
        <Section
          key={day.id}
          title={DAY_NAMES[day.kind]}
          action={di === pos.dayIndex ? <span className={styles.next}>Next</span> : null}
        >
          <ul className={styles.slots}>
            {day.slots.map((slot) => {
              const e = exercise(slot.exerciseId)
              const rx = prescribe(e, slot.role, slot.sets, {
                goal: plan.goal,
                experience: plan.experience,
                modes: plan.modes,
                week: pos.week,
                deload: pos.deload,
                sessionMinutes: plan.sessionMinutes,
                caution: cautionJoints(e, ctx.injuries).length > 0,
              })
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
                      <span className={styles.rx}>{rxLabel(rx)}</span>
                    </span>
                    <Icon name="swap" size={20} />
                  </button>
                </li>
              )
            })}
          </ul>
        </Section>
      ))}

      <Section title="Aage ka raasta">
        <Card>
          <p className={styles.road}>
            {profile.experience === 'beginner'
              ? 'Now: building the base with simple, stable lifts. After about 3 months of consistent training you level up: more volume and, at 4 days, an Upper/Lower split.'
              : profile.experience === 'intermediate'
                ? 'Now: more volume, heavier compounds, smarter blocks. After about 2 years of consistency: advanced blocks and Push/Pull/Legs at 5–6 days.'
                : 'You are at the top of the ladder. Progress now comes block by block: small jumps, honest deloads.'}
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
              Level up my plan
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
