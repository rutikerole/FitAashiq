import { useLiveQuery } from 'dexie-react-hooks'
import { DAY_NAMES } from '../../../../core/engine/split.ts'
import { digest, type Digest } from '../../../../core/stats/digest.ts'
import { db, weekOf } from '../../../../db/db.ts'

export interface ProgressDigest extends Digest {
  /** Session id → its workout's name ("Upper A"), for the calendar. */
  names: ReadonlyMap<string, string>
}

/**
 * Everything the Progress screen counts, from one read of the logs. It re-runs only when the
 * sessions or sets change (never per render or per minute): records need every set, so this is
 * the screen's one full scan. The screen paints before it lands (ADR-030).
 */
export function useProgressDigest(): ProgressDigest | undefined {
  return useLiveQuery(async () => {
    const [sessions, sets] = await Promise.all([
      db.sessions.where('status').equals('done').toArray(),
      db.sets.toArray(),
    ])
    // Built with the data, not per render: the calendar only re-renders when its inputs change.
    const names = new Map(sessions.map((s) => [s.id, DAY_NAMES[s.kind]]))
    return { ...digest(sessions, sets), names }
  }, [])
}

/** Paused weeks' Monday keys (a handful of rows). */
export function usePausedWeeks(): ReadonlySet<string> | undefined {
  return useLiveQuery(async () => new Set((await db.weekFlags.toArray()).map(weekOf)), [])
}
