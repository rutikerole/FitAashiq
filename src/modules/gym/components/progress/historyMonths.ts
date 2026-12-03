// Progress → History, grouped by month (v2 P3): "Nov · 12 dates · 1.8 lakh kg". Pure, so the
// grouping and its totals are tested without a screen.
import type { LiftSession } from '../../../../core/stats/records.ts'

export interface HistorySession {
  id: string
  startedAt: number
}

export interface MonthGroup<S extends HistorySession> {
  /** 'YYYY-MM' (local time). */
  key: string
  year: number
  /** 0–11. */
  month: number
  /** Newest first, as given. */
  sessions: S[]
  /** Σ weight × reps of the month's working sets (each workout's summary "Volume"); null until the sets are read. */
  kg: number | null
  /** Σ reps of the month's working sets; null until the sets are read. */
  reps: number | null
}

/**
 * Each finished session's volume and reps, from the digest's per-lift sets (the same working
 * sets, counted the same way, as the lifetime totals: a rep with no weight adds reps, not kg).
 */
export function sessionVolumes(
  lifts: ReadonlyMap<string, readonly LiftSession[]>,
): Map<string, { kg: number; reps: number }> {
  const out = new Map<string, { kg: number; reps: number }>()
  for (const sessions of lifts.values())
    for (const s of sessions) {
      let v = out.get(s.sessionId)
      if (!v) out.set(s.sessionId, (v = { kg: 0, reps: 0 }))
      for (const set of s.sets) {
        const r = set.reps ?? 0
        if (r <= 0) continue
        v.reps += r
        if ((set.kg ?? 0) > 0) v.kg += (set.kg ?? 0) * r
      }
    }
  return out
}

/**
 * Finished sessions (newest first) grouped by the local month they started in, newest month
 * first. `volumes` is null while the sets are still being read: the months show their dates at
 * once and their totals when the sets land.
 */
export function historyMonths<S extends HistorySession>(
  done: readonly S[],
  volumes: ReadonlyMap<string, { kg: number; reps: number }> | null,
): MonthGroup<S>[] {
  const out: MonthGroup<S>[] = []
  let cur: MonthGroup<S> | undefined
  for (const s of done) {
    const d = new Date(s.startedAt)
    const year = d.getFullYear()
    const month = d.getMonth()
    const key = `${String(year)}-${String(month + 1).padStart(2, '0')}`
    if (cur?.key !== key) {
      // Sessions arrive newest first, but a month is never split even if they don't.
      cur = out.find((m) => m.key === key)
      if (!cur) {
        cur = { key, year, month, sessions: [], kg: volumes ? 0 : null, reps: volumes ? 0 : null }
        out.push(cur)
      }
    }
    cur.sessions.push(s)
    const v = volumes?.get(s.id)
    if (v && cur.kg !== null && cur.reps !== null) {
      cur.kg += v.kg
      cur.reps += v.reps
    }
  }
  return out.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0))
}
