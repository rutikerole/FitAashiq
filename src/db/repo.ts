// All reads and writes go through here. Every write that matters mid-workout is a single
// transaction, so a crash, reload or OS kill loses at most what was being typed.
import { pickLine, type CopyContext } from '../core/copy/pick.ts'
import type { Moment } from '../core/copy/types.ts'
import { dayKey, weekStart } from '../core/dates.ts'
import { cautionJoints, exercise } from '../core/engine/candidates.ts'
import { generatePlan } from '../core/engine/generate.ts'
import { prescribe } from '../core/engine/prescribe.ts'
import { nextTarget, type ExerciseSession } from '../core/engine/progression.ts'
import { blockPosition, sessionPlan } from '../core/engine/session.ts'
import { detectPR, type PR } from '../core/stats/pr.ts'
import type { Effort, EquipmentBase, EquipmentId, Plan, Profile, SetLog } from '../core/types.ts'
import type { Units } from '../core/units.ts'
import {
  db as defaultDb,
  DEFAULT_SETTINGS,
  type AppDB,
  type SessionItem,
  type SessionRow,
  type SettingsRow,
  type WeekFlagRow,
} from './db.ts'

export const newId = () => crypto.randomUUID()

// ---------- Profile & settings ----------
export async function getSettings(d: AppDB = defaultDb): Promise<SettingsRow> {
  return (await d.settings.get('me')) ?? DEFAULT_SETTINGS
}

export async function updateSettings(
  patch: Partial<Omit<SettingsRow, 'id'>>,
  d: AppDB = defaultDb,
) {
  const current = await getSettings(d)
  await d.settings.put({ ...current, ...patch, id: 'me' })
}

export async function getProfile(d: AppDB = defaultDb): Promise<Profile | undefined> {
  const row = await d.profile.get('me')
  if (!row) return undefined
  const { id: _id, ...profile } = row
  return profile
}

/** Saves the profile, generates a fresh plan from it and makes that plan active. */
export async function saveProfileAndPlan(
  profile: Profile,
  d: AppDB = defaultDb,
  now = Date.now(),
): Promise<Plan> {
  const plan = generatePlan(profile, { id: newId(), now })
  await d.transaction('rw', [d.profile, d.plans, d.settings], async () => {
    await d.profile.put({ ...profile, id: 'me' })
    await d.plans.put(plan)
    const s = await getSettings(d)
    await d.settings.put({
      ...s,
      activePlanId: plan.id,
      // Under-18s never get Savage mode by default (ADR-010).
      savage: profile.age < 18 ? false : s.savage,
    })
  })
  return plan
}

// ---------- Plan ----------
export async function getActivePlan(d: AppDB = defaultDb): Promise<Plan | undefined> {
  const { activePlanId } = await getSettings(d)
  return activePlanId ? d.plans.get(activePlanId) : undefined
}

/** "Hamesha" swap: the plan itself changes. Regions and sets stay; only the exercise changes. */
export async function setSlotExercise(
  planId: string,
  slotId: string,
  exerciseId: string,
  d: AppDB = defaultDb,
) {
  await d.transaction('rw', d.plans, async () => {
    const plan = await d.plans.get(planId)
    if (!plan) throw new Error('Plan not found')
    const days = plan.days.map((day) => ({
      ...day,
      slots: day.slots.map((s) => (s.id === slotId ? { ...s, exerciseId } : s)),
    }))
    await d.plans.put({ ...plan, days })
  })
}

export async function doneCount(planId: string, d: AppDB = defaultDb): Promise<number> {
  return d.sessions
    .where('planId')
    .equals(planId)
    .filter((s) => s.status === 'done')
    .count()
}

export async function startManualDeload(planId: string, d: AppDB = defaultDb) {
  const count = await doneCount(planId, d)
  await d.plans.update(planId, { manualDeloadAt: count })
}

// ---------- History ----------
/** Past sessions of an exercise, most recent first: working sets + effort (for progression). */
export async function exerciseHistory(
  exerciseId: string,
  limit: number,
  d: AppDB = defaultDb,
): Promise<ExerciseSession[]> {
  const sets = await d.sets
    .where('[exerciseId+doneAt]')
    .between([exerciseId, -Infinity], [exerciseId, Infinity])
    .reverse()
    .toArray()
  const order: string[] = []
  const bySession = new Map<string, SetLog[]>()
  for (const s of sets) {
    if (s.kind !== 'work') continue
    if (!bySession.has(s.sessionId)) {
      order.push(s.sessionId)
      bySession.set(s.sessionId, [])
    }
    bySession.get(s.sessionId)?.push(s)
  }
  const sessions = await d.sessions.bulkGet(order)
  const out: ExerciseSession[] = []
  for (const [i, id] of order.entries()) {
    const session = sessions[i]
    if (session?.status !== 'done') continue
    const logged = (bySession.get(id) ?? []).sort((a, b) => a.order - b.order)
    const slotId = logged[0]?.slotId ?? ''
    out.push({ at: session.startedAt, sets: logged, effort: session.effort[slotId] ?? null })
    if (out.length >= limit) break
  }
  return out
}

/**
 * Every working set of an exercise from earlier, finished sessions — the bar a PR must beat.
 * Sets from the current session don't count, so a first session never produces "PRs" and
 * a warm-up-to-top-set ramp doesn't celebrate itself.
 */
export async function priorWorkSets(
  exerciseId: string,
  sessionId: string,
  d: AppDB = defaultDb,
): Promise<SetLog[]> {
  const sets = await d.sets
    .where('[exerciseId+doneAt]')
    .between([exerciseId, -Infinity], [exerciseId, Infinity])
    .toArray()
  const sessionIds = [...new Set(sets.map((s) => s.sessionId))].filter((id) => id !== sessionId)
  const sessions = await d.sessions.bulkGet(sessionIds)
  const done = new Set(sessions.filter((s) => s?.status === 'done').map((s) => s?.id))
  return sets.filter((s) => s.kind === 'work' && done.has(s.sessionId))
}

// ---------- Sessions ----------
export interface StartOptions {
  plan: Plan
  profile: Profile
  units: Units
  atHome?: { base: EquipmentBase; extras: EquipmentId[] }
  /** "Chhoti si date": just the main lifts, 2 sets each, for a busy day. */
  quick?: boolean
}

export async function startSession(
  opts: StartOptions,
  d: AppDB = defaultDb,
  now = Date.now(),
): Promise<SessionRow> {
  const { plan, profile, units, atHome, quick = false } = opts
  const done = await doneCount(plan.id, d)
  const pos = blockPosition(plan, done)
  const day = plan.days[pos.dayIndex]
  if (!day) throw new Error('Plan has no days')
  const planned = sessionPlan(plan, day, profile, {
    week: pos.week,
    deload: pos.deload,
    equipment: atHome,
  })
  const items: SessionItem[] = []
  const chosen = quick
    ? planned.items.slice(0, 3).map((i) => ({
        ...i,
        prescription: { ...i.prescription, sets: Math.min(2, i.prescription.sets) },
      }))
    : planned.items
  for (const item of chosen) {
    const history = await exerciseHistory(item.exerciseId, 2, d)
    const target = nextTarget({
      exercise: exercise(item.exerciseId),
      prescription: item.prescription,
      experience: plan.experience,
      units,
      history,
      deload: pos.deload,
    })
    items.push({ ...item, target, extraSets: 0 })
  }
  const session: SessionRow = {
    id: newId(),
    planId: plan.id,
    dayId: day.id,
    dayIndex: pos.dayIndex,
    kind: day.kind,
    status: 'active',
    startedAt: now,
    endedAt: null,
    block: pos.block,
    week: pos.week,
    deload: pos.deload,
    atHome: atHome?.base ?? null,
    items,
    effort: {},
    restEndsAt: null,
    restTotalSec: 0,
    lastActivityAt: now,
  }
  await d.sessions.add(session)
  return session
}

export async function getActiveSession(d: AppDB = defaultDb): Promise<SessionRow | undefined> {
  return d.sessions.where('status').equals('active').first()
}

export interface SetInput {
  kg: number | null
  reps: number | null
  sec: number | null
  rir: number | null
}

/** Logs one set atomically and reports a PR if it is one. */
export async function logSet(
  session: SessionRow,
  item: SessionItem,
  values: SetInput,
  kind: 'warmup' | 'work',
  d: AppDB = defaultDb,
  now = Date.now(),
): Promise<{ set: SetLog; pr: PR | null }> {
  return d.transaction('rw', [d.sets, d.sessions], async () => {
    const existing = await d.sets.where('sessionId').equals(session.id).toArray()
    const order = existing.filter((s) => s.slotId === item.slotId).length
    const prior = kind === 'work' ? await priorWorkSets(item.exerciseId, session.id, d) : []
    const pr = kind === 'work' ? detectPR(values, exercise(item.exerciseId).load, prior) : null
    const set: SetLog = {
      id: newId(),
      sessionId: session.id,
      exerciseId: item.exerciseId,
      slotId: item.slotId,
      order,
      kind,
      ...values,
      doneAt: now,
    }
    await d.sets.add(set)
    await d.sessions.update(session.id, { lastActivityAt: now })
    return { set, pr }
  })
}

export async function deleteSet(setId: string, d: AppDB = defaultDb) {
  await d.sets.delete(setId)
}

export async function updateSet(setId: string, values: Partial<SetInput>, d: AppDB = defaultDb) {
  await d.sets.update(setId, values)
}

export async function setRest(
  sessionId: string,
  endsAt: number | null,
  addSec = 0,
  d: AppDB = defaultDb,
) {
  await d.sessions
    .where('id')
    .equals(sessionId)
    .modify((s) => {
      s.restEndsAt = endsAt
      s.restTotalSec += addSec
    })
}

export async function setEffort(
  sessionId: string,
  slotId: string,
  effort: Effort,
  d: AppDB = defaultDb,
) {
  await d.sessions
    .where('id')
    .equals(sessionId)
    .modify((s) => {
      s.effort = { ...s.effort, [slotId]: effort }
    })
}

export async function addExtraSet(
  sessionId: string,
  slotId: string,
  delta: 1 | -1,
  d: AppDB = defaultDb,
) {
  await d.sessions
    .where('id')
    .equals(sessionId)
    .modify((s) => {
      s.items = s.items.map((i) =>
        i.slotId === slotId
          ? { ...i, extraSets: Math.max(-i.prescription.sets + 1, i.extraSets + delta) }
          : i,
      )
    })
}

/** "Sirf aaj" swap: only this session changes; the prescription follows the new exercise. */
export async function swapInSession(
  session: SessionRow,
  plan: Plan,
  slotId: string,
  exerciseId: string,
  units: Units,
  d: AppDB = defaultDb,
) {
  const item = session.items.find((i) => i.slotId === slotId)
  if (!item) throw new Error('Slot not in session')
  const e = exercise(exerciseId)
  const profile = await getProfile(d)
  const caution = profile ? cautionJoints(e, new Set(profile.injuries)).length > 0 : false
  const prescription = prescribe(e, item.role, item.prescription.sets, {
    caution,
    goal: plan.goal,
    experience: plan.experience,
    modes: plan.modes,
    week: session.week,
    deload: session.deload,
    sessionMinutes: plan.sessionMinutes,
  })
  const history = await exerciseHistory(exerciseId, 2, d)
  const target = nextTarget({
    exercise: e,
    prescription,
    experience: plan.experience,
    units,
    history,
    deload: session.deload,
  })
  await d.sessions.update(session.id, {
    items: session.items.map((i) =>
      i.slotId === slotId ? { ...i, exerciseId, prescription, target } : i,
    ),
  })
}

export async function finishSession(sessionId: string, d: AppDB = defaultDb, now = Date.now()) {
  await d.sessions.update(sessionId, { status: 'done', endedAt: now, restEndsAt: null })
}

export async function discardSession(sessionId: string, d: AppDB = defaultDb) {
  await d.transaction('rw', [d.sets, d.sessions], async () => {
    await d.sets.where('sessionId').equals(sessionId).delete()
    await d.sessions.delete(sessionId)
  })
}

// ---------- Body weight, streak pauses, copy rotation ----------
export async function logBodyweight(kg: number, d: AppDB = defaultDb, now = Date.now()) {
  await d.bodyweights.put({ date: dayKey(now), kg, at: now })
}

export async function pauseWeek(
  reason: WeekFlagRow['reason'],
  d: AppDB = defaultDb,
  now = Date.now(),
) {
  await d.weekFlags.put({ week: weekStart(now), reason })
}

export async function nextCopy(
  moment: Moment,
  ctx: CopyContext,
  d: AppDB = defaultDb,
  rand = Math.random(),
): Promise<string | null> {
  const state = await d.copyState.get(moment)
  const pick = pickLine(moment, ctx, state?.recent ?? [], rand)
  if (!pick) return null
  await d.copyState.put({ moment, recent: pick.recent })
  return pick.text
}

/** The only reliable erase on the web: delete the whole database, then start fresh. */
export async function deleteAllData(d: AppDB = defaultDb) {
  await d.delete()
  await d.open()
}
