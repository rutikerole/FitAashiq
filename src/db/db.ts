// IndexedDB schema (ADR-003). Every Dexie version that has an upgrader must be kept forever.
// PRs, streaks, targets and muscle-map volume are derived from these rows, never stored.
import { Dexie, type EntityTable } from 'dexie'
import type { Moment } from '../core/copy/types.ts'
import type {
  CustomFood,
  DayType,
  DietProfile,
  FoodLog,
  Recipe,
  WaterDay,
} from '../core/diet/model.ts'
import type { PlannedExercise } from '../core/engine/session.ts'
import type {
  DayKind,
  Effort,
  EquipmentBase,
  EquipmentId,
  Plan,
  Profile,
  SetLog,
  Target,
} from '../core/types.ts'
import type { Units } from '../core/units.ts'
import { weekKey } from '../core/dates.ts'

export type ProfileRow = Profile & { id: 'me' }

export interface SettingsRow {
  id: 'me'
  units: Units
  savage: boolean
  haptics: boolean
  sound: boolean
  motion: 'system' | 'reduced' | 'full'
  /** Sessions per week that keep the streak; null = the plan's days per week. */
  streakGoal: number | null
  activePlanId: string | null
  lastBackupAt: number | null
  persistAsked: boolean
  /**
   * Voice coach: says the next set when rest ends (ADR-028). Off by default and separate from
   * `sound`. Absent on rows saved before it existed, which read as off.
   */
  voice?: boolean
}

export const DEFAULT_SETTINGS: SettingsRow = {
  id: 'me',
  units: 'metric',
  savage: false,
  haptics: true,
  sound: false,
  motion: 'system',
  streakGoal: null,
  activePlanId: null,
  lastBackupAt: null,
  persistAsked: false,
  voice: false,
}

export type PlanRow = Plan

/** A snapshot of what was planned for this session, so history never changes under the user. */
export interface SessionItem extends PlannedExercise {
  target: Target
  /** Extra sets the user added on the fly. */
  extraSets: number
  /** Set when the user graduated to this exercise from an easier variation today. */
  graduatedFrom?: string
}

export interface SessionRow {
  id: string
  planId: string
  dayId: string
  dayIndex: number
  kind: DayKind
  status: 'active' | 'done' | 'discarded'
  startedAt: number
  endedAt: number | null
  block: number
  week: number
  deload: boolean
  atHome: EquipmentBase | null
  /** Extra kit chosen for an "aaj ghar pe" session. */
  atHomeExtras?: EquipmentId[]
  items: SessionItem[]
  /**
   * Plain-word ratings, keyed 'slotId|exerciseId' so a swap never moves a rating onto another
   * exercise. Sessions saved before that use bare slotIds: see effortOf.
   */
  effort: Record<string, Effort>
  restEndsAt: number | null
  restTotalSec: number
  /** Last time anything happened; a stale active session can be finished or discarded. */
  lastActivityAt: number
}

export type SetRow = SetLog

export interface BodyweightRow {
  /** Local 'YYYY-MM-DD'; one entry per day. */
  date: string
  kg: number
  at: number
}

export interface CopyStateRow {
  moment: Moment
  recent: string[]
}

export interface WeekFlagRow {
  /** Local Monday of the paused week as 'YYYY-MM-DD' (stable across time-zone changes). */
  week: string
  reason: 'sick' | 'injured' | 'travel'
}

/** The diet profile is one row, like settings (ADR-033). */
export type DietProfileRow = DietProfile & { id: 'me' }
export type FoodLogRow = FoodLog
export type RecipeRow = Recipe
export type CustomFoodRow = CustomFood
export type DayTypeRow = DayType
export type WaterRow = WaterDay

export type AppDB = Dexie & {
  profile: EntityTable<ProfileRow, 'id'>
  settings: EntityTable<SettingsRow, 'id'>
  plans: EntityTable<PlanRow, 'id'>
  sessions: EntityTable<SessionRow, 'id'>
  sets: EntityTable<SetRow, 'id'>
  bodyweights: EntityTable<BodyweightRow, 'date'>
  copyState: EntityTable<CopyStateRow, 'moment'>
  weekFlags: EntityTable<WeekFlagRow, 'week'>
  dietProfile: EntityTable<DietProfileRow, 'id'>
  foodLogs: EntityTable<FoodLogRow, 'id'>
  recipes: EntityTable<RecipeRow, 'id'>
  customFoods: EntityTable<CustomFoodRow, 'id'>
  dayTypes: EntityTable<DayTypeRow, 'day'>
  water: EntityTable<WaterRow, 'day'>
}

export const DB_NAME = 'fitaashiq'

export function openDb(name = DB_NAME): AppDB {
  // 'strict' durability: a set is on disk before we say it is (Chrome defaults to relaxed).
  const db = new Dexie(name, { chromeTransactionDurability: 'strict' }) as AppDB
  db.version(1).stores({
    profile: 'id',
    settings: 'id',
    plans: 'id, createdAt',
    sessions: 'id, status, startedAt, planId',
    sets: 'id, sessionId, [exerciseId+doneAt], doneAt',
    bodyweights: 'date',
    copyState: 'moment',
    weekFlags: 'week',
  })
  // v2: paused weeks are keyed by local date ('YYYY-MM-DD') instead of a timestamp, so a pause
  // made in one time zone still matches after travelling. Old rows are converted in place.
  db.version(2)
    .stores({ weekFlags: 'week' })
    .upgrade(async (tx) => {
      const table = tx.table<{ week: number | string; reason: WeekFlagRow['reason'] }>('weekFlags')
      const rows = await table.toArray()
      await table.clear()
      // bulkPut: two pauses made in different time zones can map to the same week key.
      await table.bulkPut(
        rows.map((r) => ({ ...r, week: typeof r.week === 'number' ? weekKey(r.week) : r.week })),
      )
    })
  // v3 (Khana, ADR-033): the diet tables. Adds tables only, so no upgrader and no row of the gym's
  // changes shape. A day's logs are read by `day`; frequency by `foodRef`.
  db.version(3).stores({
    dietProfile: 'id',
    foodLogs: 'id, day, foodRef',
    recipes: 'id',
    customFoods: 'id',
    dayTypes: 'day',
    water: 'day',
  })
  return db
}

export const db = openDb()

/**
 * A pause row's week key, whichever shape it was written in. v1 wrote a timestamp; an old tab
 * still running v1 code can write one after another tab upgraded the database (ADR-003), so
 * every reader goes through this.
 */
export function weekOf(row: { week: string | number }): string {
  return typeof row.week === 'number' ? weekKey(row.week) : row.week
}
