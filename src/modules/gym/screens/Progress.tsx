import { useMemo, useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLine } from '../../../app/useCopy.ts'
import { REGIONS } from '../../../core/data/regions.ts'
import { dayKey, parseDayKey, weekKey } from '../../../core/dates.ts'
import { exercise, hasExercise } from '../../../core/engine/candidates.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { buildCalendar, type CalendarModel } from '../../../core/stats/calendar.ts'
import {
  liftRecord,
  liftSeries,
  rankRecords,
  type LiftRecord,
} from '../../../core/stats/records.ts'
import { streakGoalFor } from '../../../core/stats/streak.ts'
import { Segmented } from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Empty, Header, LoveLine, Screen, Section } from '../../../ui/components/Layout.tsx'
import { HEAT_WORDS, heatStep } from '../../../ui/muscle-map/heat.ts'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { BodyweightCard } from '../components/BodyweightCard.tsx'
import { LifetimeCard, StreakCard } from '../components/progress/Hero.tsx'
import { IshqCalendar } from '../components/progress/IshqCalendar.tsx'
import { RecordsWall } from '../components/progress/RecordsWall.tsx'
import { useProgressData } from '../components/progress/useProgressData.ts'
import { useNow, useStats } from '../hooks.ts'
import styles from './Progress.module.css'

const WEEK = 7 * 86_400_000
const hafte = (n: number) => `${String(n)} ${n === 1 ? 'hafta' : 'hafte'}`
const openSession = (id: string) => {
  navigate(`/progress/session/${id}`)
}

/** The calendar's headline: how long, how many dates, the longest run of kept weeks. */
function calendarSummary(cal: CalendarModel, firstEver: number | null, now: number) {
  if (cal.dates === 0)
    return {
      big: 'Calendar khaali hai.',
      sub: firstEver === null ? 'Pehli date ka intezaar hai.' : 'Is saal abhi tak koi date nahi.',
    }
  const span =
    firstEver !== null && firstEver >= (cal.weeks[0]?.start ?? 0)
      ? hafte(Math.max(1, Math.ceil((now - firstEver) / WEEK)))
      : 'Ek saal'
  const paused = cal.weeks.filter((w) => w.paused).length
  return {
    big: `${span}, ${String(cal.dates)} ${cal.dates === 1 ? 'date' : 'dates'}.`,
    sub: [
      cal.bestRun > 0
        ? `Sabse lamba streak: ${hafte(cal.bestRun)}.`
        : 'Pehla poora hafta abhi baaki hai.',
      paused > 0 ? `${hafte(paused)} pause pe, streak safe.` : '',
    ]
      .filter(Boolean)
      .join(' '),
  }
}

export function Progress() {
  const { plan, settings } = useApp()
  const stats = useStats()
  const data = useProgressData()
  const [mapView, setMapView] = useState<'map' | 'list'>('map')
  // The calendar changes with the day, not the minute: it is rebuilt at midnight.
  const today = dayKey(useNow(60_000))
  const goal = streakGoalFor(settings.streakGoal, plan?.daysPerWeek ?? 3)
  const youth = plan?.modes.youth === true

  const calendar = useMemo(
    () =>
      data &&
      buildCalendar({ days: data.digest.days, now: parseDayKey(today), paused: data.paused, goal }),
    [data, today, goal],
  )
  const records = useMemo(() => {
    const list: LiftRecord[] = []
    for (const [id, sessions] of data?.digest.lifts ?? []) {
      if (!hasExercise(id)) continue
      const r = liftRecord(id, liftSeries(sessions, exercise(id).load, { noEstimate: youth }))
      if (r) list.push(r)
    }
    return list
  }, [data, youth])
  const names = useMemo(
    () => new Map((stats?.done ?? []).map((s) => [s.id, DAY_NAMES[s.kind]])),
    [stats?.done],
  )

  const empty = stats !== undefined && stats.done.length === 0
  const emptyLine = useCopyLine(empty ? 'empty_history' : null)
  if (!stats || !data || !calendar) return null
  const units = settings.units
  const firstEver = stats.done[stats.done.length - 1]?.startedAt ?? null
  const summary = calendarSummary(calendar, firstEver, parseDayKey(today))
  const wall = rankRecords(records, 5)
  const others = [...records].sort(
    (a, b) => b.sessions - a.sessions || a.exerciseId.localeCompare(b.exerciseId),
  )

  return (
    <Screen label="Progress">
      <Header title="Progress" />
      <LifetimeCard lifetime={data.digest.lifetime} units={units} />
      <StreakCard
        streak={stats.streak}
        pausedThisWeek={data.paused.has(weekKey(parseDayKey(today)))}
      />

      <Section title="Ishq Calendar">
        <Card className={styles.calendarCard}>
          <div id="calendar-summary" className={styles.calendarSummary}>
            <p className={styles.calendarBig}>{summary.big}</p>
            <p className={styles.sub}>{summary.sub}</p>
          </div>
          <IshqCalendar
            model={calendar}
            names={names}
            onOpen={openSession}
            describedBy="calendar-summary"
          />
        </Card>
      </Section>

      <Section title="Records">
        {wall.length > 0 ? (
          <RecordsWall records={wall} units={units} />
        ) : (
          <Empty title="Abhi koi history nahi">
            <LoveLine text={emptyLine} />
          </Empty>
        )}
      </Section>

      <Section
        title="Is hafte ki body"
        action={
          <div className={styles.toggle}>
            <Segmented
              label="Muscle view"
              value={mapView}
              onChange={setMapView}
              options={[
                { value: 'map', label: 'Map' },
                { value: 'list', label: 'List' },
              ]}
            />
          </div>
        }
      >
        <Card>
          {mapView === 'map' ? (
            <>
              <MuscleMap heat={stats.heat} size="lg" label="Weekly muscle volume" />
              <ol className={styles.legend} aria-hidden="true">
                {HEAT_WORDS.map((w, i) => (
                  <li key={w}>
                    <span className={styles.swatch} data-step={i} />
                    {w}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <ul className={styles.regions}>
              {REGIONS.filter((r) => (plan?.targets[r.id] ?? 0) > 0).map((r) => {
                const sets = stats.load[r.id] ?? 0
                const target = plan?.targets[r.id] ?? 0
                return (
                  <li key={r.id}>
                    <span>{r.label}</span>
                    <span className={styles.bar} aria-hidden="true">
                      <span
                        className={styles.fill}
                        style={{ transform: `scaleX(${String(Math.min(1, sets / target))})` }}
                      />
                    </span>
                    <span className={`${styles.regionN} num`}>
                      {sets.toFixed(1).replace('.0', '')}/{target.toFixed(1).replace('.0', '')}
                    </span>
                    <span className="visually-hidden">{HEAT_WORDS[heatStep(sets / target)]}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </Section>

      <BodyweightCard chart />

      {others.length > wall.length ? (
        <details className={styles.all}>
          <summary className={styles.allSummary}>
            Saare exercises <span className="num">({others.length})</span>
          </summary>
          <ul className={styles.rows}>
            {others.map((r) => (
              <li key={r.exerciseId}>
                <a className={styles.row} href={`#/progress/exercise/${r.exerciseId}`}>
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>{exercise(r.exerciseId).name}</span>
                    <span className={styles.sub}>
                      {r.sessions} {r.sessions === 1 ? 'session' : 'sessions'}
                    </span>
                  </span>
                  <Icon name="next" size={18} />
                </a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {empty ? null : (
        <Section title="History">
          <ul className={styles.rows}>
            {stats.done.slice(0, 30).map((s) => (
              <li key={s.id}>
                <a className={styles.row} href={`#/progress/session/${s.id}`}>
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>{DAY_NAMES[s.kind]}</span>
                    <span className={styles.sub}>
                      {new Date(s.startedAt).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      })}
                      {s.deload ? ' · deload' : ''}
                      {s.atHome ? ' · ghar pe' : ''}
                    </span>
                  </span>
                  <Icon name="next" size={18} />
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Screen>
  )
}
