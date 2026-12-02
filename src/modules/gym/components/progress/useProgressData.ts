import { useLiveQuery } from 'dexie-react-hooks'
import { digest, type Digest } from '../../../../core/stats/digest.ts'
import { db, weekOf } from '../../../../db/db.ts'

/**
 * Everything the Progress screen counts, from one read of the logs. It re-runs only when the
 * sessions or sets change (never per render or per minute): records need every set, so this is
 * the screen's one full scan. The screen paints before it lands (ADR-030).
 */
export function useProgressDigest(): Digest | undefined {
  return useLiveQuery(async () => {
    const [sessions, sets] = await Promise.all([
      db.sessions.where('status').equals('done').toArray(),
      db.sets.toArray(),
    ])
    return digest(sessions, sets)
  }, [])
}

/** Paused weeks' Monday keys (a handful of rows). */
export function usePausedWeeks(): ReadonlySet<string> | undefined {
  return useLiveQuery(async () => new Set((await db.weekFlags.toArray()).map(weekOf)), [])
}
