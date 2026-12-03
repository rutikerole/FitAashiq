// Reads what the Summary's duel row needs (ADR-035): each of the session's lifts with its finished
// history, read the way the exercise page reads it; summaryDuel then picks one.
import { exercise, hasExercise } from '../../core/engine/candidates.ts'
import { pickDuel, summaryDuel, type LiftDuel } from '../../core/stats/duel.ts'
import type { LiftSession } from '../../core/stats/records.ts'
import { db, type SetRow } from '../../db/db.ts'

/** Working sets of one exercise per finished session (as ExerciseDetail reads them). */
async function liftHistory(exerciseId: string): Promise<LiftSession[]> {
  const sets = await db.sets
    .where('[exerciseId+doneAt]')
    .between([exerciseId, -Infinity], [exerciseId, Infinity])
    .toArray()
  const sessions = new Map(
    (await db.sessions.bulkGet([...new Set(sets.map((s) => s.sessionId))]))
      .filter((s) => s?.status === 'done')
      .map((s) => [s?.id, s]),
  )
  const bySession = new Map<string, SetRow[]>()
  for (const s of sets) {
    if (s.kind !== 'work' || !sessions.has(s.sessionId)) continue
    const list = bySession.get(s.sessionId)
    if (list) list.push(s)
    else bySession.set(s.sessionId, [s])
  }
  return [...bySession].map(([sessionId, list]) => ({
    sessionId,
    at: sessions.get(sessionId)?.startedAt ?? 0,
    sets: list,
  }))
}

/**
 * The duel the Summary of `sessionId` offers, or null. "Now" is that session. Under-18s get no
 * estimate, judged by the plan the session was trained on, as the Summary's records are.
 */
export async function readSummaryDuel(
  sessionId: string,
  youthNow: boolean,
): Promise<LiftDuel | null> {
  const session = await db.sessions.get(sessionId)
  if (session?.status !== 'done') return null
  const youth = (await db.plans.get(session.planId))?.modes.youth ?? youthNow
  const sets = await db.sets.where('sessionId').equals(sessionId).toArray()
  const ids = [
    ...new Set(
      sets
        .filter((s) => s.kind === 'work')
        .sort((a, b) => a.doneAt - b.doneAt)
        .map((s) => s.exerciseId),
    ),
  ].filter(hasExercise)
  const duels: LiftDuel[] = []
  for (const exerciseId of ids) {
    const duel = pickDuel(await liftHistory(exerciseId), exercise(exerciseId).load, {
      noEstimate: youth,
      nowId: sessionId,
    })
    if (duel) duels.push({ exerciseId, duel })
  }
  return summaryDuel(duels, (id) => exercise(id).mechanic === 'compound')
}
