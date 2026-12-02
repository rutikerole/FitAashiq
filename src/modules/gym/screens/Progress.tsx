import { useDeferredValue, useMemo, useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLine } from '../../../app/useCopy.ts'
import { REGIONS } from '../../../core/data/regions.ts'
import { dayKey, parseDayKey, weekKey } from '../../../core/dates.ts'
import { exercise, hasExercise } from '../../../core/engine/candidates.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { buildCalendar, type CalendarModel } from '../../../core/stats/calendar.ts'
import {
  byId,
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
import { usePausedWeeks, useProgressDigest } from '../components/progress/useProgressData.ts'
import { useNow, useStats } from '../hooks.ts'
import styles from './Progress.module.css'

const WEEK = 7 * 86_400_000
const EMPTY_NAMES: ReadonlyMap<string, string> = new Map()
const hafte = (n: number) => `${String(n)} ${n === 1 ? 'hafta' : 'hafte'}`
const openSession = (id: string) => {
  navigate(`/progress/session/${id}`)
}

/**
 * The calendar's headline: how long, how many dates, the longest run of kept weeks. One line
 * each, so the card keeps its height while the logs load. (Paused weeks are counted in the
 * calendar's legend.)
 */
function calendarSummary(cal: CalendarModel, firstEver: number | null, now: number) {
  if (cal.dates === 0)
    return {
      count: null,
      big: 'Calendar khaali hai.',
      sub: firstEver === null ? 'Pehli date ka intezaar hai.' : 'Is saal abhi tak koi date nahi.',
    }
  const span =
    firstEver !== null && firstEver >= (cal.weeks[0]?.start ?? 0)
      ? hafte(Math.max(1, Math.ceil((now - firstEver) / WEEK)))
      : 'Ek saal'
  return {
    count: `${span}, `,
    big: `${String(cal.dates)} ${cal.dates === 1 ? 'date' : 'dates'}.`,
    sub:
      cal.bestRun > 0
        ? `Saal ka sabse lamba streak: ${hafte(cal.bestRun)}.`
        : 'Pehla poora hafta abhi baaki hai.',
  }
}

export function Progress() {
  const { plan, settings } = useApp()
  const stats = useStats()
  // The screen paints with the streak (fast); the totals, calendar and records fill in when the
  // one full read of the logs lands, into space already kept for them.
  const data = useProgressDigest()
  const paused = usePausedWeeks()
  const [mapView, setMapView] = useState<'map' | 'list'>('map')
  // The calendar changes with the day, not the minute: it is rebuilt at midnight.
  const today = dayKey(useNow(60_000))
  const goal = streakGoalFor(settings.streakGoal, plan?.daysPerWeek ?? 3)
  const youth = plan?.modes.youth === true

  const calendar = useMemo(
    () =>
      data && paused && buildCalendar({ days: data.days, now: parseDayKey(today), paused, goal }),
    [data, paused, today, goal],
  )
  const records = useMemo(() => {
    const list: LiftRecord[] = []
    for (const [id, sessions] of data?.lifts ?? []) {
      if (!hasExercise(id)) continue
      const r = liftRecord(id, liftSeries(sessions, exercise(id).load, { noEstimate: youth }))
      if (r) list.push(r)
    }
    return list
  }, [data, youth])
  // The 371-cell grid renders in a second, background pass: the hero paints first, and the
  // first frame is not one long task (measured at 6× CPU, ADR-030).
  const grid = useDeferredValue(calendar)
  const wall = useMemo(() => rankRecords(records, 5), [records])
  const others = useMemo(
    () => [...records].sort((a, b) => b.sessions - a.sessions || byId(a, b)),
    [records],
  )

  const empty = stats !== undefined && stats.done.length === 0
  const emptyLine = useCopyLine(empty ? 'empty_history' : null)
  if (!stats || !paused) return null
  const units = settings.units
  const firstEver = stats.done[stats.done.length - 1]?.startedAt ?? null
  const summary = calendar
    ? calendarSummary(calendar, firstEver, parseDayKey(today))
    : { count: null, big: '\u00a0', sub: '\u00a0' }

  return (
    <Screen label="Progress">
      <Header title="Progress" />
      <LifetimeCard lifetime={data?.lifetime ?? null} fresh={empty} units={units} />
      <StreakCard streak={stats.streak} pausedThisWeek={paused.has(weekKey(parseDayKey(today)))} />

      <Section title="Ishq Calendar">
        <Card className={styles.calendarCard} aria-busy={grid ? undefined : true}>
          <div id="calendar-summary" className={styles.calendarSummary}>
            <p className={styles.calendarBig}>
              {summary.count}
              <span className={summary.count ? styles.calendarCount : undefined}>
                {summary.big}
              </span>
            </p>
            <p className={styles.sub}>{summary.sub}</p>
          </div>
          <div className={styles.calendarSlot}>
            {grid ? (
              <IshqCalendar
                // A new day re-opens the calendar on today.
                key={today}
                model={grid}
                names={data?.names ?? EMPTY_NAMES}
                onOpen={openSession}
                describedBy="calendar-summary"
              />
            ) : null}
          </div>
        </Card>
      </Section>

      <Section title="Records">
        {wall.length > 0 ? (
          <RecordsWall records={wall} units={units} />
        ) : data === undefined ? (
          <div className={styles.recordsWait} aria-busy="true" />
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
            Saare exercises
            <span className={`${styles.allCount} num`}>{others.length}</span>
            <span className={styles.allChevron} aria-hidden="true">
              <Icon name="next" size={18} />
            </span>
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
