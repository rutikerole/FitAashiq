// Export / import of all personal data (ADR-002, ADR-016). Import is the app's only untrusted
// input, so it is size-capped, parsed with a pollution-stripping reviver, strictly validated,
// and applied all-or-nothing in one transaction.
import { forgetLocalState } from '../platform/localState.ts'
import { db as defaultDb, weekOf, type AppDB } from './db.ts'

import { dayKey, weekKey } from '../core/dates.ts'
import { cleanNickname, cleanText } from '../core/text.ts'

export const BACKUP_FORMAT = 3
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024

export async function exportData(d: AppDB = defaultDb, now = Date.now()) {
  const [profile, settings, plans, sessions, sets, bodyweights, weekFlags, diet] =
    await Promise.all([
      d.profile.get('me'),
      d.settings.get('me'),
      d.plans.toArray(),
      d.sessions.where('status').equals('done').toArray(),
      d.sets.toArray(),
      d.bodyweights.toArray(),
      d.weekFlags.toArray(),
      exportDiet(d),
    ])
  const done = new Set(sessions.map((s) => s.id))
  const file = {
    app: 'fitaashiq' as const,
    format: BACKUP_FORMAT,
    exportedAt: new Date(now).toISOString(),
    data: {
      profile: profile ?? null,
      settings: settings ?? null,
      plans,
      sessions,
      sets: sets.filter((s) => done.has(s.sessionId)),
      bodyweights,
      // Any old-shaped (v1) pause row is written out in today's shape, one per week: where an old
      // tab's row sits beside today's for the same week, today's wins (ADR-003).
      weekFlags: [
        ...new Map(
          [...weekFlags]
            .sort((a, b) => Number(typeof a.week === 'string') - Number(typeof b.week === 'string'))
            .map((f) => [weekOf(f), { ...f, week: weekOf(f) }]),
        ).values(),
      ],
      diet,
    },
  }
  // The file holds exactly what an import of it will read (the import cleans every string), so
  // the check below tests what will be restored. Older nicknames may not fit once normalised.
  const read = JSON.parse(JSON.stringify(file), reviver) as typeof file
  if (read.data.profile)
    read.data.profile = {
      ...read.data.profile,
      nickname: cleanNickname(read.data.profile.nickname),
    }
  return read
}

/** Khana's tables (ADR-033). Always written, empty when diet was never used. */
async function exportDiet(d: AppDB) {
  const [profile, foodLogs, recipes, customFoods, dayTypes, water] = await Promise.all([
    d.dietProfile.get('me'),
    d.foodLogs.toArray(),
    d.recipes.toArray(),
    d.customFoods.toArray(),
    d.dayTypes.toArray(),
    d.water.toArray(),
  ])
  return { profile: profile ?? null, foodLogs, recipes, customFoods, dayTypes, water }
}

export function backupFileName(now = Date.now()): string {
  return `fitaashiq-backup-${dayKey(now)}.json` // local date, not UTC
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function reviver(key: string, value: unknown): unknown {
  if (FORBIDDEN_KEYS.has(key)) return undefined
  if (typeof value === 'string') return cleanText(value)
  return value
}

export type ImportResult =
  | { ok: true; sessions: number; sets: number }
  | { ok: false; reason: 'too_big' | 'not_json' | 'invalid' | 'future_version'; issues?: string[] }

/** Parses and validates a backup file's text. Never touches the database. */
export async function parseBackup(text: string, size = text.length) {
  if (size > MAX_BACKUP_BYTES) return { ok: false as const, reason: 'too_big' as const }
  let raw: unknown
  try {
    raw = JSON.parse(text, reviver)
  } catch {
    return { ok: false as const, reason: 'not_json' as const }
  }
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'format' in raw &&
    typeof raw.format === 'number' &&
    raw.format > BACKUP_FORMAT
  ) {
    return { ok: false as const, reason: 'future_version' as const }
  }
  const { validateBackup } = await import('./importSchema.ts')
  const result = validateBackup(migrate(raw))
  if (!result.ok) return { ok: false as const, reason: 'invalid' as const, issues: result.issues }
  return { ok: true as const, backup: result.backup }
}

/**
 * Old backup formats are upgraded before validation (pure, like the DB migrations).
 * v1 → v2: paused weeks were timestamps, now local 'YYYY-MM-DD' keys.
 * v2 → v3: Khana adds an optional `diet` section; a format-2 file has none and is otherwise
 * unchanged.
 */
export function migrate(raw: unknown): unknown {
  const v2 = migrate1to2(raw)
  if (typeof v2 !== 'object' || v2 === null || !('format' in v2) || v2.format !== 2) return v2
  return { ...v2, format: 3 }
}

function migrate1to2(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || !('format' in raw) || raw.format !== 1) return raw
  if (!('data' in raw) || typeof raw.data !== 'object' || raw.data === null) return raw
  const data = raw.data as Record<string, unknown>
  const flags = Array.isArray(data.weekFlags) ? (data.weekFlags as unknown[]) : []
  return {
    ...raw,
    format: 2,
    data: {
      ...data,
      weekFlags: flags.map((f) =>
        typeof f === 'object' && f !== null && 'week' in f && typeof f.week === 'number'
          ? { ...f, week: weekKey(f.week) }
          : f,
      ),
    },
  }
}

/** Checks an export against the import schema, so a backup the app can't restore is never saved. */
export async function exportChecked(d: AppDB = defaultDb, now = Date.now()) {
  const data = await exportData(d, now)
  const { validateBackup } = await import('./importSchema.ts')
  const result = validateBackup(JSON.parse(JSON.stringify(data)))
  return result.ok ? { ok: true as const, data } : { ok: false as const, issues: result.issues }
}

/** Replaces ALL data with the backup, in one transaction: it either fully applies or not at all. */
/** When the first finished workout started: what tells one history from another. */
async function firstWorkoutAt(d: AppDB): Promise<number | null> {
  const first = await d.sessions
    .orderBy('startedAt')
    .filter((s) => s.status === 'done')
    .first()
  return first?.startedAt ?? null
}

export async function importBackup(
  text: string,
  d: AppDB = defaultDb,
  size?: number,
): Promise<ImportResult> {
  const parsed = await parseBackup(text, size)
  if (!parsed.ok) return parsed
  const { data } = parsed.backup
  // Already loaded by parseBackup; fetched before the transaction (no foreign awaits inside it).
  const { TS_MIN, TS_MAX } = await import('./importSchema.ts')
  const firstBefore = await firstWorkoutAt(d)
  // A backup made before Khana (no diet section) of this same history leaves the diet on the
  // phone alone: restoring it must not wipe meals it never knew about. Another history's backup
  // replaces everything, diet included, as before (ADR-033).
  const firstInFile = data.sessions
    .filter((s) => s.status === 'done')
    .reduce<number | null>(
      (min, s) => (min === null || s.startedAt < min ? s.startedAt : min),
      null,
    )
  const keepDiet = !data.diet && firstInFile === firstBefore
  const gymTables = [
    d.profile,
    d.settings,
    d.plans,
    d.sessions,
    d.sets,
    d.bodyweights,
    d.weekFlags,
    d.copyState,
  ]
  const dietTables = [d.dietProfile, d.foodLogs, d.recipes, d.customFoods, d.dayTypes, d.water]
  const tables = [...gymTables, ...dietTables]
  await d.transaction('rw', tables, async () => {
    await Promise.all((keepDiet ? gymTables : tables).map((t) => t.clear()))
    if (data.profile) await d.profile.put(data.profile)
    // This data is at least as recent as the backup it came from.
    if (data.settings) {
      // Only a date the schema accepts: an out-of-range one (exportedAt is free text) would make
      // every later export fail its own check, for good.
      const at = Date.parse(parsed.backup.exportedAt)
      await d.settings.put({
        ...data.settings,
        lastBackupAt:
          Number.isInteger(at) && at >= TS_MIN && at <= TS_MAX ? at : data.settings.lastBackupAt,
      })
    }
    await d.plans.bulkPut(data.plans)
    await d.sessions.bulkPut(data.sessions)
    await d.sets.bulkPut(data.sets)
    await d.bodyweights.bulkPut(data.bodyweights)
    await d.weekFlags.bulkPut(data.weekFlags)
    // Diet is replaced like everything else, unless kept above (a pre-Khana backup of this history).
    const diet = data.diet
    if (diet) {
      if (diet.profile) await d.dietProfile.put(diet.profile)
      await d.foodLogs.bulkPut(diet.foodLogs)
      await d.recipes.bulkPut(diet.recipes)
      await d.customFoods.bulkPut(diet.customFoods)
      await d.dayTypes.bulkPut(diet.dayTypes)
      await d.water.bulkPut(diet.water)
    }
  })
  // Another history's letter and ceremony state go with it. Restoring your own backup keeps
  // them: the ceremony already seen and the letter put away must not come back (pass 79). A
  // history is known by its first finished workout, as the ceremony itself tells them apart.
  if ((await firstWorkoutAt(d)) !== firstBefore) forgetLocalState()
  return { ok: true, sessions: data.sessions.length, sets: data.sets.length }
}
