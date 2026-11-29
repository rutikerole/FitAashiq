import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { useCopyLine } from '../../../app/useCopy.ts'
import { REGIONS } from '../../../core/data/regions.ts'
import { exercise, hasExercise } from '../../../core/engine/candidates.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { e1rm } from '../../../core/stats/pr.ts'
import { formatWeight } from '../../../core/units.ts'
import { db } from '../../../db/db.ts'
import { Segmented } from '../../../ui/components/Controls.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import {
  Card,
  Empty,
  Header,
  Kicker,
  LoveLine,
  Screen,
  Section,
} from '../../../ui/components/Layout.tsx'
import { HEAT_WORDS, heatStep } from '../../../ui/muscle-map/heat.ts'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { BodyweightCard } from '../components/BodyweightCard.tsx'
import { StreakBadge } from '../components/StreakBadge.tsx'
import { useStats } from '../hooks.ts'
import styles from './Progress.module.css'

interface Best {
  exerciseId: string
  kg: number
  e1rm: number
  reps: number
  sec: number
  sessions: number
}

export function Progress() {
  const { plan, settings } = useApp()
  const stats = useStats()
  const [mapView, setMapView] = useState<'map' | 'list'>('map')
  const bests = useLiveQuery(async () => {
    const done = new Set(
      (await db.sessions.where('status').equals('done').primaryKeys()).map(String),
    )
    const sets = (await db.sets.toArray()).filter((s) => s.kind === 'work' && done.has(s.sessionId))
    const map = new Map<string, Best & { ids: Set<string> }>()
    for (const s of sets) {
      if (!hasExercise(s.exerciseId)) continue
      const b = map.get(s.exerciseId) ?? {
        exerciseId: s.exerciseId,
        kg: 0,
        e1rm: 0,
        reps: 0,
        sec: 0,
        sessions: 0,
        ids: new Set(),
      }
      // A weight with no completed rep (a failed attempt saved as 0 reps) is not a record.
      if ((s.reps ?? 0) >= 1 || s.sec !== null) b.kg = Math.max(b.kg, s.kg ?? 0)
      b.e1rm = Math.max(b.e1rm, e1rm(s.kg ?? 0, s.reps ?? 0) ?? 0)
      b.reps = Math.max(b.reps, s.reps ?? 0)
      b.sec = Math.max(b.sec, s.sec ?? 0)
      b.ids.add(s.sessionId)
      b.sessions = b.ids.size
      map.set(s.exerciseId, b)
    }
    return [...map.values()].sort((a, b) => b.sessions - a.sessions || b.e1rm - a.e1rm)
  }, [])
  const empty = stats !== undefined && stats.done.length === 0
  const emptyLine = useCopyLine(empty ? 'empty_history' : null)
  if (!stats) return null
  const units = settings.units

  return (
    <Screen label="Progress">
      <Header title="Progress" right={<StreakBadge streak={stats.streak} />} />
      <Card>
        <div className={styles.streak}>
          <div>
            <Kicker>Streak</Kicker>
            <p className={styles.big}>
              <span className="num">{stats.streak.current}</span>{' '}
              {stats.streak.current === 1 ? 'week' : 'weeks'}
            </p>
            <p className={styles.sub}>Best: {stats.streak.best} · rest days never break it</p>
          </div>
          <div className={styles.week}>
            <Kicker>This week</Kicker>
            <p className={styles.big}>
              <span className="num">{stats.streak.thisWeek.done}</span>/{stats.streak.thisWeek.goal}
            </p>
          </div>
        </div>
      </Card>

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

      {empty ? (
        <Empty title="Abhi koi history nahi">
          <LoveLine text={emptyLine} />
        </Empty>
      ) : (
        <>
          <Section title="Records">
            <ul className={styles.rows}>
              {(bests ?? []).slice(0, 12).map((b) => {
                const e = exercise(b.exerciseId)
                const value =
                  e.load === 'time'
                    ? `${String(b.sec)} s`
                    : e.load === 'reps'
                      ? `${String(b.reps)} reps`
                      : formatWeight(b.kg, units)
                return (
                  <li key={b.exerciseId}>
                    <a className={styles.row} href={`#/progress/exercise/${b.exerciseId}`}>
                      <span className={styles.rowText}>
                        <span className={styles.rowName}>{e.name}</span>
                        <span className={styles.sub}>
                          {b.sessions} {b.sessions === 1 ? 'session' : 'sessions'}
                          {b.e1rm > 0 && e.load === 'weight' && plan?.modes.youth !== true
                            ? ` · e1RM ${formatWeight(b.e1rm, units)}`
                            : ''}
                        </span>
                      </span>
                      <span className={`${styles.rowValue} num`}>{value}</span>
                      <Icon name="next" size={18} />
                    </a>
                  </li>
                )
              })}
            </ul>
          </Section>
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
        </>
      )}
    </Screen>
  )
}
