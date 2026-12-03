import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useState } from 'react'
import { db } from '../../../db/db.ts'
import { useApp } from '../../../app/context.ts'
import { reasonOf } from '../../../app/errors.ts'
import { navigate } from '../../../app/router.ts'
import { gentleFor, useCopyLine } from '../../../app/useCopy.ts'
import type { Moment } from '../../../core/copy/types.ts'
import { exercise } from '../../../core/engine/candidates.ts'
import { generalWarmup } from '../../../core/engine/prescribe.ts'
import { blockPosition, plannedMinutes } from '../../../core/engine/session.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { supersetTag } from '../../../core/engine/superset.ts'
import type { EquipmentBase, EquipmentId, RegionId } from '../../../core/types.ts'
import {
  discardSession,
  finishErrorText,
  finishSession,
  previewSession,
  startSession,
} from '../../../db/repo.ts'
import { useToast } from '../../../ui/components/toastContext.ts'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { haptic } from '../../../platform/haptics.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Kicker, LoveLine, Screen } from '../../../ui/components/Layout.tsx'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { AtHomeSheet } from '../components/AtHomeSheet.tsx'
import { forgetRestOpen } from '../components/workout/rest.ts'
import { BodyweightCard } from '../components/BodyweightCard.tsx'
import { SkipSheet } from '../components/SkipSheet.tsx'
import { StreakBadge } from '../components/StreakBadge.tsx'
import { useNow, useStats, type Stats } from '../hooks.ts'
import styles from './Home.module.css'

// Rishta (ADR-027): the meter, its breakdown, the level-up ceremony, the letter and their
// engines are one chunk, loaded after Home. If an update removed it from this old tab, Home
// says so in place of the card, and nothing else is lost.
const Rishta = lazy(() =>
  import('../components/rishta/RishtaHome.tsx').then(
    (m) => ({ default: m.RishtaHome }),
    () => ({ default: RishtaUnavailable }),
  ),
)

/** Which copy moment fits the user's situation right now (ADR-009 / RESEARCH §C.5). */
function moodFor(
  stats: Stats,
  deload: boolean,
  isLegDay: boolean,
  days: number,
): { m: Moment; days?: number } {
  const since = stats.streak.daysSinceLast
  const expectedGap = Math.ceil(7 / days)
  if (since !== null && since >= 10) return { m: 'comeback_long', days: since }
  if (since !== null && since > expectedGap + 2) return { m: 'comeback_short', days: since }
  if (stats.streak.brokeLastWeek) return { m: 'streak_broken' }
  if (stats.streak.thisWeek.kept) return { m: 'rest_day' }
  if (stats.done.length === 0) return { m: 'workout_start' }
  if (deload) return { m: 'deload' }
  if (isLegDay) return { m: 'leg_day' }
  return { m: 'workout_start' }
}

export function Home() {
  const { profile, plan, settings, active } = useApp()
  const toast = useToast()
  const stats = useStats()
  const now = useNow(60_000)
  const activeSets = useLiveQuery(
    () => (active ? db.sets.where('sessionId').equals(active.id).count() : 0),
    [active?.id],
  )
  const [sheet, setSheet] = useState<null | 'skip' | 'home' | 'discard'>(null)
  const [busy, setBusy] = useState(false)
  // Exactly what "Workout shuru karo" will start, graduations to a harder rung included.
  const preview = useLiveQuery(
    async () =>
      plan && profile && !active
        ? await previewSession({ plan, profile, units: settings.units })
        : undefined,
    [plan, profile, settings.units, active?.id, stats?.planDone],
  )
  if (!plan || !profile) return null

  const pos = blockPosition(plan, stats?.planDone ?? 0)
  const day = plan.days[pos.dayIndex]
  // The preview is the session the workout will run (a deload halves the sets), not the plan row.
  // Nothing is shown until both it and the block position are known: a stand-in named the old
  // rung on a graduation day, and the position before stats load painted day 1, week 1 (pass 66).
  // Both reads must describe the same position: stats and the preview are separate live queries,
  // and a workout finished elsewhere could otherwise leave the old list under the new day (pass 67).
  const ready =
    stats !== undefined &&
    preview !== undefined &&
    preview.pos.dayIndex === pos.dayIndex &&
    preview.pos.week === pos.week &&
    preview.pos.deload === pos.deload
  const nextUp = preview?.items ?? []
  const nextMinutes = Math.round(
    plannedMinutes(nextUp, plan.goal, plan.sessionMinutes) +
      generalWarmup(plan.sessionMinutes, plan.modes.older),
  )
  const legRegions = new Set<RegionId>(['quads', 'hamstrings_hip', 'hamstrings_knee', 'glute_max'])
  const isLegDay = day?.slots.some((s, i) => i < 2 && legRegions.has(s.region)) ?? false
  const mood = stats ? moodFor(stats, pos.deload, isLegDay, plan.daysPerWeek) : null

  async function start(
    opts: { atHome?: { base: EquipmentBase; extras: EquipmentId[] }; quick?: boolean } = {},
  ) {
    if (!plan || !profile || busy) return
    setBusy(true)
    haptic('success')
    try {
      await startSession({ plan, profile, units: settings.units, ...opts })
    } catch (e) {
      setBusy(false) // the button must work again, not stay disabled
      toast(`Workout shuru nahi hua (${reasonOf(e)}). Please try again.`, 'plain')
      return
    }
    navigate('/workout')
  }

  const name = profile.nickname.trim()
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  })
  const dayHeat: Partial<Record<RegionId, number>> = {}
  for (const s of day?.slots ?? [])
    dayHeat[s.region] = Math.min(1, (dayHeat[s.region] ?? 0) + s.sets / 3)

  return (
    <Screen label="Today">
      <header className={styles.top}>
        <div>
          <Kicker>{today}</Kicker>
          <h1 className={styles.hello}>{name ? `Namaste, ${name}` : 'Namaste, aashiq'}</h1>
        </div>
        {stats ? <StreakBadge streak={stats.streak} /> : null}
      </header>

      <HomeLine
        moment={mood?.m ?? null}
        days={mood?.days}
        streak={stats?.streak.current}
        gentle={stats?.recovering === true || pos.deload}
      />

      {active ? (
        <Card className={styles.today}>
          <Kicker>Workout chal raha hai</Kicker>
          <h2 className={styles.dayName}>{DAY_NAMES[active.kind]}</h2>
          <p className={styles.meta}>
            Started{' '}
            {new Date(active.startedAt).toLocaleString('en-IN', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
            })}
            . Everything you logged is saved.
          </p>
          <Button
            size="hero"
            block
            onClick={() => {
              navigate('/workout')
            }}
          >
            Resume karo
          </Button>
          {now - active.lastActivityAt > 6 * 3_600_000 && (activeSets ?? 0) > 0 ? (
            <Button
              variant="secondary"
              block
              onClick={() => {
                finishSession(active.id, undefined, active.lastActivityAt).then(
                  forgetRestOpen, // the workout's rest ended with it
                  (e: unknown) => {
                    toast(finishErrorText(e), 'plain')
                  },
                )
              }}
            >
              Purana hai: finish it as it was
            </Button>
          ) : null}
          <Button
            variant="ghost"
            block
            onClick={() => {
              setSheet('discard')
            }}
          >
            Discard this workout…
          </Button>
        </Card>
      ) : day && !ready ? (
        <Card className={`${styles.today} ${styles.todayLoading}`} aria-busy="true">
          <span className="visually-hidden">Loading today&apos;s workout</span>
        </Card>
      ) : day ? (
        <Card className={styles.today}>
          <div className={styles.todayHead}>
            <div>
              <Kicker>
                {pos.deload
                  ? 'Deload week · halka rakho'
                  : `Next up · week ${String(pos.week + 1)} of ${String(plan.loadingWeeks)}`}
              </Kicker>
              <h2 className={styles.dayName}>{DAY_NAMES[day.kind]}</h2>
              <p className={styles.meta}>
                {nextUp.length} exercises · ~{Math.min(nextMinutes, plan.sessionMinutes)} min
              </p>
            </div>
            <MuscleMap heat={dayHeat} size="sm" label={`Muscles in ${DAY_NAMES[day.kind]}`} />
          </div>
          <ol className={styles.preview}>
            {nextUp.map((s) => (
              <li key={s.slotId}>
                <span className={styles.sets}>{s.prescription.sets}×</span>{' '}
                {exercise(s.exerciseId).name}
                {s.superset ? (
                  <span className={styles.pairTag}>
                    {' '}
                    · Superset {supersetTag(nextUp, s.slotId)}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
          <Button size="hero" block disabled={busy} onClick={() => void start()}>
            Workout shuru karo
          </Button>
          <div className={styles.row}>
            <Button
              variant="secondary"
              onClick={() => {
                setSheet('home')
              }}
            >
              <Icon name="home" size={20} /> Aaj ghar pe
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setSheet('skip')
              }}
            >
              <Icon name="skip" size={20} /> Aaj skip
            </Button>
          </div>
        </Card>
      ) : null}

      {/* After today's card: the primary action is never kept waiting for the Rishta. Then the
          letter (inside the chunk, under the meter), this week, and body weight once logged. */}
      {stats && (ready || active || !day) ? (
        <Suspense fallback={<RishtaWait />}>
          <Rishta
            done={stats.done}
            deload={pos.deload}
            gentle={stats.recovering || gentleFor(profile)}
            placeholder={<RishtaWait />}
          />
        </Suspense>
      ) : (
        <RishtaWait />
      )}

      {stats ? <WeekCard week={stats.streak.thisWeek} heat={stats.heat} /> : null}

      <BodyweightCard loggedOnly />

      <AtHomeSheet
        open={sheet === 'home'}
        onClose={() => {
          setSheet(null)
        }}
        initial={profile.equipment === 'gym' ? 'home' : profile.equipment}
        initialExtras={profile.extras}
        onStart={(atHome) => {
          setSheet(null)
          void start({ atHome })
        }}
      />
      <Sheet
        open={sheet === 'discard' && active !== undefined}
        onClose={() => {
          setSheet(null)
        }}
        title="Workout discard karein?"
      >
        <p className={styles.meta}>
          Every set logged in this workout will be deleted. This cannot be undone.
        </p>
        <div className={styles.row}>
          <Button
            variant="secondary"
            onClick={() => {
              setSheet(null)
            }}
          >
            Rehne do
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (active) void discardSession(active.id).then(forgetRestOpen)
              setSheet(null)
            }}
          >
            Haan, discard
          </Button>
        </div>
      </Sheet>
      <SkipSheet
        open={sheet === 'skip'}
        onClose={() => {
          setSheet(null)
        }}
        onQuick={() => {
          setSheet(null)
          void start({ quick: true })
        }}
      />
    </Screen>
  )
}

function HomeLine({
  moment,
  days,
  streak,
  gentle,
}: {
  moment: Moment | null
  days?: number
  streak?: number
  /** Back from being ill, or a deload: no pushing, no roasting. */
  gentle: boolean
}) {
  const line = useCopyLine(
    moment,
    { days, streak, gentle },
    `${moment ?? ''}-${String(days ?? '')}`,
  )
  return <LoveLine text={line} />
}

/** This week: the count and the map once there is a session; before that, one quiet row. */
function WeekCard({ week, heat }: { week: Stats['streak']['thisWeek']; heat: Stats['heat'] }) {
  const dots = (
    <ol className={styles.dots} aria-hidden="true">
      {Array.from({ length: week.goal }, (_, i) => (
        <li key={i} className={i < week.done ? styles.dotOn : styles.dot} />
      ))}
    </ol>
  )
  if (week.done === 0)
    return (
      <Card className={styles.weekEmpty}>
        {dots}
        <p className={styles.weekLine}>
          Is hafte ki pehli date baaki hai
          <span className="visually-hidden">. 0/{week.goal} sessions.</span>
        </p>
      </Card>
    )
  return (
    <Card>
      <div className={styles.weekHead}>
        <div>
          <Kicker>Is hafte ka pyaar</Kicker>
          <p className={styles.weekCount}>
            <span className="num">{week.done}</span>/{week.goal} sessions
          </p>
        </div>
        {dots}
      </div>
      <div className={styles.weekMap}>
        <MuscleMap heat={heat} size="md" label="Muscles trained this week" />
      </div>
    </Card>
  )
}

/**
 * The Rishta card's shape while its chunk and the history load: a heart, the name and the
 * Yaadein row, so the card fills in where it already stands. Decorative.
 */
function RishtaWait() {
  return (
    <div className={styles.rishtaWait} aria-hidden="true">
      <span className={styles.waitHeart} />
      <span className={styles.waitText} />
      <span className={styles.waitFoot} />
    </div>
  )
}

function RishtaUnavailable() {
  return (
    <p className={`${styles.meta} ${styles.rishtaOff}`} role="note">
      Rishta meter abhi load nahi hua. App band karke dobara kholo: sab wahin milega.
    </p>
  )
}
