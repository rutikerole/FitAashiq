import { useLiveQuery } from 'dexie-react-hooks'
import { digest, type Digest } from '../../../../core/stats/digest.ts'
import { db, weekOf } from '../../../../db/db.ts'

export interface ProgressData {
  digest: Digest
  /** Paused weeks' Monday keys. */
  paused: ReadonlySet<string>
}

/**
 * Everything the Progress screen draws, from one read of the logs. It re-runs only when the
 * sessions, sets or pauses change (never per render or per minute): records need every set, so
 * this is the screen's one full scan.
 */
export function useProgressData(): ProgressData | undefined {
  return useLiveQuery(async () => {
    const [sessions, sets, flags] = await Promise.all([
      db.sessions.where('status').equals('done').toArray(),
      db.sets.toArray(),
      db.weekFlags.toArray(),
    ])
    return { digest: digest(sessions, sets), paused: new Set(flags.map(weekOf)) }
  }, [])
}
