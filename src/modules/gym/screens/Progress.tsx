import { Fragment, useDeferredValue, useMemo, useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLine } from '../../../app/useCopy.ts'
import { REGIONS } from '../../../core/data/regions.ts'
import { dayKey, parseDayKey, weekKey } from '../../../core/dates.ts'
import { exercise, hasExercise } from '../../../core/engine/candidates.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { buildCalendar, MONTHS, type CalendarModel } from '../../../core/stats/calendar.ts'
import { bigNumber } from '../../../core/stats/format.ts'
import {
  byId,
  liftRecord,
  liftSeries,
  rankRecords,
  type LiftRecord,
} from '../../../core/stats/records.ts'
import { streakGoalFor } from '../../../core/stats/streak.ts'
import { enoughHistory, wrappedWindows } from '../../../core/stats/wrapped.ts'
import { KG_PER_LB, type Units } from '../../../core/units.ts'
import type { SessionRow } from '../../../db/db.ts'
import { Segmented } from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Empty, Header, LoveLine, Screen, Section } from '../../../ui/components/Layout.tsx'
import { HEAT_WORDS, heatStep } from '../../../ui/muscle-map/heat.ts'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { BodyweightCard } from '../components/BodyweightCard.tsx'
import { LifetimeCard, StreakLine } from '../components/progress/Hero.tsx'
import {
  historyMonths,
  sessionVolumes,
  type MonthGroup,
} from '../components/progress/historyMonths.ts'
import { IshqCalendar } from '../components/progress/IshqCalendar.tsx'
import { RecordsWall } from '../components/progress/RecordsWall.tsx'
import { usePausedWeeks, useProgressDigest } from '../components/progress/useProgressData.ts'
import { useNow, useStats } from '../hooks.ts'
import { saalEdition, saalSeen } from './saalSeen.ts'
import styles from './Progress.module.css'

const WEEK = 7 * 86_400_000
const EMPTY_NAMES: ReadonlyMap<string, string> = new Map()
/** The records wall ranks compound lifts first (wallTier). */
const isCompound = (id: string) => hasExercise(id) && exercise(id).mechanic === 'compound'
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
        ? `Is saal ka best: ${hafte(cal.bestRun)}.`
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
  const wall = useMemo(() => rankRecords(records, 5, isCompound), [records])
  const others = useMemo(
    () => [...records].sort((a, b) => b.sessions - a.sessions || byId(a, b)),
    [records],
  )
  const volumes = useMemo(() => (data ? sessionVolumes(data.lifts) : null), [data])
  const months = useMemo(() => historyMonths(stats?.done ?? [], volumes), [stats?.done, volumes])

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
      {empty ? null : <SaalRow firstAt={firstEver} now={parseDayKey(today)} />}

      <Section title="Ishq Calendar">
        <Card className={styles.calendarCard} aria-busy={grid ? undefined : true}>
          <StreakLine
            streak={stats.streak}
            pausedThisWeek={paused.has(weekKey(parseDayKey(today)))}
          />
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

      <Section title="Records ki deewar">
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
                      {r.sessions} {r.sessions === 1 ? 'date' : 'dates'}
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
        <Section title="Dates ki diary">
          <HistoryByMonth months={months} volumes={volumes} units={units} now={today} />
        </Section>
      )}
    </Screen>
  )
}

/**
 * The way into "Saal bhar ka ishq" (ADR-034): the year as a story. "Naya" until this edition
 * (a calendar year once offered, else the last 365 days) has been opened on this device.
 */
function SaalRow({ firstAt, now }: { firstAt: number | null; now: number }) {
  const windows = wrappedWindows(firstAt, now)
  const ready = enoughHistory(firstAt, now)
  const fresh = ready && !saalSeen(saalEdition(windows))
  const year = windows.find((w) => w.kind === 'year')
  return (
    <a className={styles.saal} href="#/saal">
      <span className={styles.saalHeart} aria-hidden="true">
        <Icon name="heart" size={22} />
      </span>
      <span className={styles.rowText}>
        <span className={styles.saalTitle}>Saal bhar ka ishq</span>
        <span className={styles.sub}>
          {!ready
            ? 'Abhi kahaani shuru hui hai'
            : year
              ? `Pichle 365 din aur ${year.label}, card dar card`
              : 'Pichle 365 din, card dar card'}
        </span>
      </span>
      {fresh ? <span className={styles.saalNew}>Naya</span> : null}
      <Icon name="next" size={18} />
    </a>
  )
}

/** "1.8 lakh kg", "41.2K lb", or "1,240 reps" for bodyweight training; null while counting. */
function volumeText(kg: number | null, reps: number | null, units: Units): string | null {
  if (kg === null || reps === null) return null
  if (kg > 0)
    return units === 'metric' ? `${bigNumber(kg)} kg` : `${bigNumber(kg / KG_PER_LB, 'western')} lb`
  return reps > 0 ? `${bigNumber(reps, units === 'metric' ? 'indian' : 'western')} reps` : null
}

/**
 * History by month (v2 P3): "Nov · 12 dates · 1.8 lakh kg". The newest month is open; the rest
 * are folded, each a native disclosure (keyboard, screen readers and Find all work), and a
 * folded month renders no rows at all, so two years of dates cost nothing until opened.
 */
function HistoryByMonth({
  months,
  volumes,
  units,
  now,
}: {
  months: readonly MonthGroup<SessionRow>[]
  volumes: ReadonlyMap<string, { kg: number; reps: number }> | null
  units: Units
  /** Today's day key: the year label follows the clock. */
  now: string
}) {
  // Months the person opened or closed; any other month is open only if it is the newest.
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map())
  const thisYear = Number(now.slice(0, 4))
  const isOpen = (m: MonthGroup<SessionRow>, i: number) => toggled.get(m.key) ?? i === 0
  return (
    <div className={styles.months}>
      {months.map((m, i) => {
        const open = isOpen(m, i)
        const total = volumeText(m.kg, m.reps, units)
        return (
          <Fragment key={m.key}>
            {m.year !== thisYear && months[i - 1]?.year !== m.year ? (
              <p className={styles.yearRow} aria-hidden="true">
                {m.year}
              </p>
            ) : null}
            <details
              className={styles.month}
              open={open}
              onToggle={(e) => {
                const next = e.currentTarget.open
                if (next !== open) setToggled((t) => new Map(t).set(m.key, next))
              }}
            >
              <summary className={styles.monthHead}>
                <span className={styles.monthName}>
                  {MONTHS[m.month]}
                  {/* The year is a divider above its months; a screen reader hears it here. */}
                  {m.year === thisYear ? null : <span className="visually-hidden"> {m.year}</span>}
                </span>
                <span className={styles.monthMeta}>
                  <span className="num">{m.sessions.length}</span>{' '}
                  {m.sessions.length === 1 ? 'date' : 'dates'}
                  {total ? (
                    <>
                      {' · '}
                      <span className="num">{total}</span>
                    </>
                  ) : null}
                </span>
                <span className={styles.allChevron} aria-hidden="true">
                  <Icon name="next" size={18} />
                </span>
              </summary>
              {open ? (
                <ul className={`${styles.rows} ${styles.monthRows}`}>
                  {m.sessions.map((s) => {
                    const v = volumes?.get(s.id)
                    const vol = v ? volumeText(v.kg, v.reps, units) : null
                    return (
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
                          {vol ? <span className={`${styles.rowVol} num`}>{vol}</span> : null}
                          <Icon name="next" size={18} />
                        </a>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </details>
          </Fragment>
        )
      })}
    </div>
  )
}
