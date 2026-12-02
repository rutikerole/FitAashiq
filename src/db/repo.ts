// All reads and writes go through here. Every write that matters mid-workout is a single
// transaction, so a crash, reload or OS kill loses at most what was being typed.
import { forgetLocalState } from '../platform/localState.ts'
import type { CopyContext } from '../core/copy/pick.ts'
import type { Moment } from '../core/copy/types.ts'
import { addDays, dayKey, weekKey, weekStart } from '../core/dates.ts'
import { candidates, cautionJoints, exercise, hasExercise } from '../core/engine/candidates.ts'
import {
  contextFrom,
  equipmentFor,
  planBlocker,
  type EngineContext,
} from '../core/engine/context.ts'
import { generatePlan } from '../core/engine/generate.ts'
import { prescribe } from '../core/engine/prescribe.ts'
import { nextTarget, type ExerciseSession } from '../core/engine/progression.ts'
import { blockPosition, sessionPlan } from '../core/engine/session.ts'
import { withoutHalfPairs } from '../core/engine/superset.ts'
import { maxVolumeStep } from '../core/engine/volume.ts'
import { nextVolumeStep } from '../core/engine/blocks.ts'
import { detectPR, type PR } from '../core/stats/pr.ts'
import {
  EFFORT_RIR,
  type Effort,
  type EquipmentBase,
  type EquipmentId,
  type Plan,
  type PlanDay,
  type Profile,
  type SetLog,
  type Slot,
} from '../core/types.ts'
import type { Units } from '../core/units.ts'
import {
  db as defaultDb,
  DEFAULT_SETTINGS,
  weekOf,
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

export interface RebuildOptions {
  /** Set the volume step instead of carrying it (ADR-026). */
  volumeStep?: number
  /** The session whose finish earned the step, and the weekly sets it really added. */
  raised?: { by: string; sets: number }
}

/**
 * The engine picks its defaults without knowing the person's kept swaps, so a slot a raise adds
 * can default to the very exercise they swapped in elsewhere that day (pass 40). A day never
 * lists an exercise twice: the engine's default gives way, the person's own choice stays.
 */
function withoutRepeats(day: PlanDay, ctx: EngineContext): PlanDay {
  const chosen = (sl: Slot) => sl.swapped === true || sl.graduated === true
  const used = new Set(day.slots.filter(chosen).map((sl) => sl.exerciseId))
  return {
    ...day,
    slots: day.slots.map((sl) => {
      if (chosen(sl)) return sl
      if (!used.has(sl.exerciseId)) {
        used.add(sl.exerciseId)
        return sl
      }
      const current = exercise(sl.exerciseId)
      const options = candidates(sl.region, sl.role, ctx).filter((e) => !used.has(e.id))
      // Same timing as the budgeted default where possible (same type, same one-side flag).
      const next =
        options.find(
          (e) =>
            e.mechanic === current.mechanic &&
            e.load === current.load &&
            e.unilateral === current.unilateral,
        ) ?? options[0]
      if (!next) return sl
      used.add(next.id)
      return { ...sl, exerciseId: next.id }
    }),
  }
}

/** The engine version whose slot ids follow creation order (ADR-026); older ones did not. */
const CREATION_ORDER_IDS = 3

/** Saves the profile, generates a fresh plan from it and makes that plan active. */
export async function saveProfileAndPlan(
  profile: Profile,
  d: AppDB = defaultDb,
  now = Date.now(),
  opts: RebuildOptions = {},
): Promise<Plan> {
  // Keep the user's "hamesha" swaps where the new plan has the same slot and the choice is still
  // a valid alternative for them (e.g. after a level-up or a health update).
  const previous = await getActivePlan(d)
  const oldProfile = await getProfile(d)
  // Earned volume survives profile edits; a new goal or level starts from that table's start.
  const sameTable =
    oldProfile !== undefined &&
    oldProfile.goal === profile.goal &&
    oldProfile.experience === profile.experience
  const volumeStep = opts.volumeStep ?? (sameTable ? (previous?.volumeStep ?? 0) : 0)
  const fresh = generatePlan(profile, { id: newId(), now, volumeStep })
  const ctx = contextFrom(profile)
  // A slot counts as the user's choice if it is flagged, or (plans saved before the flag
  // existed) if it differs from what the engine would have picked for the old profile.
  const oldDefaults = new Map(
    oldProfile && previous
      ? generatePlan(oldProfile, {
          id: 'old',
          now,
          volumeStep: previous.volumeStep ?? 0,
        }).days.flatMap((day) => day.slots.map((sl) => [sl.id, sl.exerciseId] as const))
      : [],
  )
  // Ladder graduations are earned for a given kit: they carry over only if the kit is unchanged.
  const sameKit =
    oldProfile !== undefined &&
    oldProfile.equipment === profile.equipment &&
    [...oldProfile.extras].sort().join() === [...profile.extras].sort().join()
  // Engine 2 numbered a region's slots in display order, engine 3 in creation order (ADR-026):
  // two same-region slots on a day can trade ids. For an older plan, a slot is matched by its
  // day, region and place among that region's slots, which both engines order the same way.
  const legacy = previous !== undefined && previous.engineVersion < CREATION_ORDER_IDS
  const keysOf = (days: readonly PlanDay[]) =>
    new Map(
      days.flatMap((day, di) => {
        const seen = new Map<string, number>()
        return day.slots.map((sl) => {
          const n = (seen.get(sl.region) ?? 0) + 1
          seen.set(sl.region, n)
          return [sl.id, legacy ? `${String(di)}|${sl.region}|${String(n)}` : sl.id] as const
        })
      }),
    )
  const oldKey = keysOf(previous?.days ?? [])
  const newKey = keysOf(fresh.days)
  const kept = new Map(
    previous?.days.flatMap((day) =>
      day.slots
        .filter(
          (sl) =>
            sl.swapped === true ||
            (sl.graduated === true && sameKit) ||
            (sl.swapped === undefined &&
              sl.graduated === undefined &&
              oldDefaults.has(sl.id) &&
              oldDefaults.get(sl.id) !== sl.exerciseId),
        )
        .map(
          (sl) =>
            [
              oldKey.get(sl.id) ?? sl.id,
              { id: sl.exerciseId, graduated: sl.graduated === true && sl.swapped !== true },
            ] as const,
        ),
    ),
  )
  // Same split and days: the training block continues instead of restarting at week 1
  // (editing body weight or confirming clearance shouldn't reset a lifter's block).
  const sameShape =
    previous !== undefined &&
    previous.split === fresh.split &&
    previous.days.length === fresh.days.length &&
    previous.loadingWeeks === fresh.loadingWeeks
  const carried = sameShape
    ? (previous.carriedSessions ?? 0) + (await doneCount(previous.id, d))
    : 0
  const plan: Plan = {
    ...fresh,
    ...(carried > 0 ? { carriedSessions: carried } : {}),
    ...(sameShape && previous.manualDeloadAt !== undefined
      ? {
          manualDeloadAt: previous.manualDeloadAt,
          ...(previous.manualDeloadBlock !== undefined
            ? { manualDeloadBlock: previous.manualDeloadBlock }
            : {}),
        }
      : {}),
    ...(opts.raised ? { volumeRaised: opts.raised } : {}),
    days: fresh.days.map((day) =>
      withoutRepeats(
        {
          ...day,
          slots: day.slots.map((sl) => {
            const old = kept.get(newKey.get(sl.id) ?? sl.id)
            const valid =
              old !== undefined && candidates(sl.region, sl.role, ctx).some((e) => e.id === old.id)
            if (!valid) return sl
            return old.graduated
              ? { ...sl, exerciseId: old.id, graduated: true }
              : { ...sl, exerciseId: old.id, swapped: true }
          }),
        },
        ctx,
      ),
    ),
  }
  // A new experience level restarts the level-up count (no double level-up from old sessions).
  const levelSince =
    oldProfile && oldProfile.experience === profile.experience
      ? (oldProfile.levelSince ?? oldProfile.createdAt)
      : now
  await d.transaction('rw', [d.profile, d.plans, d.settings, d.sessions, d.sets], async () => {
    await d.profile.put({ ...profile, levelSince, id: 'me' })
    await d.plans.put(plan)
    // A workout in progress (e.g. a raise completed at launch while it was already started) moves
    // with the block: it was counted out of `carried`, so on the old plan it would never count
    // and the same day would come round again. Same shape means the same slot ids.
    if (sameShape) {
      // An older plan's slot ids may differ from the new one's: the workout's items, its logged
      // sets and its effort ratings all name slots, so all three are translated together.
      const byKey = new Map([...newKey].map(([id, key]) => [key, id]))
      const translate = (id: string) => (legacy ? (byKey.get(oldKey.get(id) ?? '') ?? id) : id)
      const moved = await d.sessions
        .where('planId')
        .equals(previous.id)
        .filter((x) => x.status === 'active')
        .toArray()
      for (const row of moved) {
        await d.sessions.update(row.id, {
          planId: plan.id,
          items: row.items.map((i) => ({ ...i, slotId: translate(i.slotId) })),
          effort: Object.fromEntries(
            Object.entries(row.effort).map(([key, e]) => {
              const [slotId = '', ...rest] = key.split('|')
              return [[translate(slotId), ...rest].join('|'), e]
            }),
          ),
        })
        if (legacy)
          await d.sets
            .where('sessionId')
            .equals(row.id)
            .modify((x) => {
              x.slotId = translate(x.slotId)
            })
      }
    }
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
      slots: day.slots.map((s) => (s.id === slotId ? { ...s, exerciseId, swapped: true } : s)),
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

/** An early deload needs the workout in progress finished (or discarded) first. */
export class WorkoutRunningError extends Error {
  constructor() {
    super('A workout is in progress')
    this.name = 'WorkoutRunningError'
  }
}

export async function startManualDeload(planId: string, d: AppDB = defaultDb) {
  // The running workout was built heavy but would take the first deload slot when it finished:
  // the person would get one light workout fewer than the sheet promised.
  if (await getActiveSession(d)) throw new WorkoutRunningError()
  // A raise still owed for the block just finished comes first (a deload would void it).
  await resumePendingAdvanceSafely(d, Date.now())
  // That may have rebuilt the plan: the deload goes on the plan that is active now.
  const active = await getActivePlan(d)
  const plan = active ?? (await d.plans.get(planId))
  if (!plan) throw new Error('startManualDeload: no such plan')
  const done = await doneCount(plan.id, d)
  // Remember which block this deload ends: an earlier early deload shifted the boundaries.
  const { block } = blockPosition(plan, done)
  await d.plans.update(plan.id, {
    manualDeloadAt: done + (plan.carriedSessions ?? 0),
    manualDeloadBlock: block,
  })
}

// ---------- History ----------
/** The plain-word effort a RIR was recorded from (EFFORT_RIR in reverse), if it was one. */
export function effortFromRir(rir: number | null): Effort | null {
  const hit = (Object.entries(EFFORT_RIR) as [Effort, number][]).find(([, r]) => r === rir)
  return hit ? hit[0] : null
}

/** Past sessions of an exercise, most recent first: working sets + effort (for progression). */
export async function exerciseHistory(
  exerciseId: string,
  limit: number,
  d: AppDB = defaultDb,
): Promise<ExerciseSession[]> {
  // Reading every set of a lifted-for-years exercise (32,000 sets: ~300 ms) on each Home preview
  // and workout start was the cost (pass 61). Sessions are few, sets are many: so the usable
  // sessions are known first, and one newest-first cursor over this exercise's sets stops as soon
  // as `limit` of them are found, in the order the full read gave them (by each session's newest
  // set). Each chosen session's sets are then loaded whole: a session's sets need not be together
  // in time (a clock fixed mid-workout, pass 62). One read transaction, one linear walk: nothing
  // logged elsewhere can shift it, and a deep read doesn't hold `sets` for long (pass 63).
  if (limit <= 0) return []
  return d.transaction('r', [d.sets, d.sessions], async () => {
    const newest = () =>
      d.sets
        .where('[exerciseId+doneAt]')
        .between([exerciseId, -Infinity], [exerciseId, Infinity])
        .reverse()
    /** Sessions in the order the full read gave them (each first seen by its newest set). */
    const sessionsOf = (sets: readonly SetLog[]) => {
      const ids: string[] = []
      const seen = new Set<string>()
      for (const s of sets) {
        if (s.kind !== 'work' || seen.has(s.sessionId)) continue
        seen.add(s.sessionId)
        ids.push(s.sessionId)
      }
      return ids
    }
    /** The first `limit` usable ones (done, not a deload: deload weeks are deliberately light and
     *  must not become the next block's baseline). Only these few sessions are read. */
    const usable = async (ids: readonly string[]) =>
      (await d.sessions.bulkGet([...ids]))
        .filter((x): x is SessionRow => x?.status === 'done' && !x.deload)
        .slice(0, limit)
    // Most reads end within a few sessions: walk a short cursor collecting a few more candidate
    // sessions than needed (some may be deloads), then read just those. Reading every session up
    // front cost more than the old full read on a 4-day split (pass 64); a cursor step costs more
    // than a row of one bulk read, so a walk that runs long falls back to that bulk read.
    const WALK = 150
    const enough = limit + 6
    let steps = 0
    const candidates: string[] = []
    const seen = new Set<string>()
    await newest()
      .until(() => steps >= WALK || candidates.length >= enough)
      .each((s) => {
        steps += 1
        if (s.kind !== 'work' || seen.has(s.sessionId)) return
        seen.add(s.sessionId)
        candidates.push(s.sessionId)
      })
    let chosen = await usable(candidates)
    const exhausted = steps < WALK && candidates.length < enough // read every set there is
    if (chosen.length < limit && !exhausted)
      chosen = await usable(sessionsOf(await newest().toArray()))
    const out: ExerciseSession[] = []
    for (const session of chosen) {
      // Same order as the full read: by set order; ties (one exercise in two slots of a session)
      // newest first, then by key descending, as that read's reverse index walk gave them.
      const logged = (await d.sets.where('sessionId').equals(session.id).toArray())
        .filter((s) => s.exerciseId === exerciseId && s.kind === 'work')
        .sort(
          (a, b) =>
            a.order - b.order || b.doneAt - a.doneAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
        )
      const slotId = logged[0]?.slotId ?? ''
      // Per-exercise rating; very old sessions may only have the RIR on the last set.
      const effort =
        effortOf(session, slotId, exerciseId) ??
        effortFromRir(logged[logged.length - 1]?.rir ?? null)
      out.push({ at: session.startedAt, sets: logged, effort })
    }
    return out
  })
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

/**
 * Today's workout as `startSession` would build it, graduations to a harder rung included,
 * without writing anything. Home previews this, so the preview never names an exercise the
 * workout then replaces (pass 45).
 */
export async function previewSession(opts: StartOptions, d: AppDB = defaultDb) {
  return buildItems(opts, d)
}

async function buildItems(opts: StartOptions, d: AppDB) {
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
  // Quick workout: the 3 most important lifts by role (main lifts first), kept in session order.
  // Supersets pull partners forward, so the first 3 in order could include an accessory.
  const rank = { main: 0, secondary: 1, accessory: 2 } as const
  const top = new Set(
    [...planned.items]
      .sort((a, b) => rank[a.role] - rank[b.role])
      .slice(0, 3)
      .map((i) => i.slotId),
  )
  const chosen = quick
    ? withoutHalfPairs(
        planned.items
          .filter((i) => top.has(i.slotId))
          .map((i) => ({
            ...i,
            prescription: { ...i.prescription, sets: Math.min(2, i.prescription.sets) },
          })),
      )
    : planned.items
  const base = contextFrom(profile)
  const ctx = atHome
    ? { ...base, base: atHome.base, equipment: equipmentFor(atHome.base, atHome.extras) }
    : base
  const used = new Set(chosen.map((i) => i.exerciseId))
  for (const item of chosen) {
    // A rung counts only if it is a valid alternative for this very slot (same region and role),
    // usable with today's kit and not already in the session: coverage stays guaranteed.
    const slotOptions = new Set(candidates(item.region, item.role, ctx).map((e) => e.id))
    const canUse = (id: string) => slotOptions.has(id) && !used.has(id)
    const target = await targetFor(
      item.exerciseId,
      item.prescription,
      plan,
      units,
      pos.deload,
      d,
      canUse,
    )
    // Graduated on a bodyweight ladder: train the harder variation from today (and from now on).
    const next = target.switchTo
    if (next && canUse(next)) {
      const e = exercise(next)
      const prescription = prescribe(e, item.role, item.prescription.sets, {
        goal: plan.goal,
        experience: plan.experience,
        modes: plan.modes,
        week: pos.week,
        deload: pos.deload,
        sessionMinutes: plan.sessionMinutes,
        caution: cautionJoints(e, ctx.injuries).length > 0,
      })
      used.add(next)
      // The new rung starts at the bottom of its own range; its ladder is checked the same way.
      // The new rung starts from its own history; it never climbs a second rung the same day.
      const first = await targetFor(next, prescription, plan, units, pos.deload, d, () => false)
      items.push({
        ...item,
        exerciseId: next,
        prescription,
        target: first,
        extraSets: 0,
        graduatedFrom: item.exerciseId,
      })
      continue
    }
    items.push({ ...item, target, extraSets: 0 })
  }
  return { pos, day, items }
}

export async function startSession(
  opts: StartOptions,
  d: AppDB = defaultDb,
  now = Date.now(),
  retried = false,
): Promise<SessionRow> {
  const { plan, atHome } = opts
  const running = await getActiveSession(d)
  if (running) return running // never two active workouts (double tap, second tab)
  const { pos, day, items } = await buildItems(opts, d)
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
    atHomeExtras: atHome?.extras ?? [],
    items,
    effort: {},
    restEndsAt: null,
    restTotalSec: 0,
    lastActivityAt: now,
  }
  // Check-and-add in one transaction: two taps or two tabs can never create two workouts. The
  // plan is checked there too: a rebuild (the launch-time raise) may have committed while this
  // session was being built from the screen's copy. Its own move of active workouts ran before
  // this one existed, so the session would be stranded on the old plan: build again instead.
  const stored = await d.transaction('rw', [d.sessions, d.settings], async () => {
    const existing = await d.sessions.where('status').equals('active').first()
    if (existing) return existing
    const { activePlanId } = await getSettings(d)
    if (activePlanId && activePlanId !== plan.id) return null
    await d.sessions.add(session)
    return session
  })
  if (stored) return stored
  const current = await getActivePlan(d)
  if (!current || retried) throw new Error('The plan changed while the workout was starting')
  return startSession({ ...opts, plan: current }, d, now, true)
}

async function targetFor(
  exerciseId: string,
  prescription: SessionItem['prescription'],
  plan: Plan,
  units: Units,
  deload: boolean,
  d: AppDB,
  canUse?: (id: string) => boolean,
) {
  return nextTarget({
    exercise: exercise(exerciseId),
    prescription,
    experience: plan.experience,
    units,
    history: await exerciseHistory(exerciseId, 2, d),
    deload,
    canUse,
  })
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
  return d.transaction('rw', [d.sets, d.sessions, d.profile], async () => {
    const existing = await d.sets.where('sessionId').equals(session.id).toArray()
    const mine = existing.filter(
      (s) => s.slotId === item.slotId && s.exerciseId === item.exerciseId,
    )
    const order = mine.reduce((max, s) => Math.max(max, s.order + 1), 0)
    const prior = kind === 'work' ? await priorWorkSets(item.exerciseId, session.id, d) : []
    const youth = ((await d.profile.get('me'))?.age ?? 18) < 18
    const pr =
      kind === 'work'
        ? detectPR(values, exercise(item.exerciseId).load, prior, { noEstimate: youth })
        : null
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
      s.restTotalSec = Math.min(86_400, Math.max(0, s.restTotalSec + addSec))
    })
}

/** Starts a rest of `sec` seconds from now (the clock is read here, not in render code). */
export async function startRest(
  sessionId: string,
  sec: number,
  d: AppDB = defaultDb,
  now = Date.now(),
) {
  await setRest(sessionId, now + sec * 1000, sec, d)
}

export const effortKey = (slotId: string, exerciseId: string) => `${slotId}|${exerciseId}`

/**
 * The rating given to this exercise in this slot. Ratings are per exercise, so swapping X → Y
 * → X, or swapping after an extra set, never loses or moves one. Sessions saved before ratings
 * were per exercise used the bare slotId: that rating belongs to the exercise the slot ended on.
 */
export function effortOf(
  session: Pick<SessionRow, 'effort' | 'items'>,
  slotId: string,
  exerciseId: string,
): Effort | undefined {
  const own = session.effort[effortKey(slotId, exerciseId)]
  if (own) return own
  const legacy = session.effort[slotId]
  return legacy && session.items.some((i) => i.slotId === slotId && i.exerciseId === exerciseId)
    ? legacy
    : undefined
}

export async function setEffort(
  sessionId: string,
  slotId: string,
  exerciseId: string,
  effort: Effort,
  d: AppDB = defaultDb,
) {
  await d.sessions
    .where('id')
    .equals(sessionId)
    .modify((s) => {
      s.effort = { ...s.effort, [effortKey(slotId, exerciseId)]: effort }
    })
}

export const MAX_EXTRA_SETS = 10

export async function addExtraSet(
  sessionId: string,
  slotId: string,
  delta: 1 | -1,
  d: AppDB = defaultDb,
) {
  await d.transaction('rw', [d.sessions, d.sets], async () => {
    const session = await d.sessions.get(sessionId)
    const item = session?.items.find((i) => i.slotId === slotId)
    if (!item) return
    // Never plan fewer sets than are already logged (a double-tapped "− Set" on a slow phone
    // could otherwise hide a logged set), and never fewer than one.
    const logged = await d.sets
      .where('sessionId')
      .equals(sessionId)
      .filter((x) => x.slotId === slotId && x.exerciseId === item.exerciseId && x.kind === 'work')
      .count()
    const floor = Math.max(1, logged) - item.prescription.sets
    await d.sessions
      .where('id')
      .equals(sessionId)
      .modify((s) => {
        s.items = s.items.map((i) =>
          i.slotId === slotId
            ? {
                ...i,
                extraSets: Math.min(MAX_EXTRA_SETS, Math.max(floor, i.extraSets + delta)),
              }
            : i,
        )
      })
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
  // The item's sets are already today's (a deload has halved them, "Aaj ghar pe" may have
  // trimmed them): the swap keeps that count instead of halving a deload's sets a second time.
  const prescription = {
    ...prescribe(e, item.role, item.prescription.sets, {
      caution,
      goal: plan.goal,
      experience: plan.experience,
      modes: plan.modes,
      week: session.week,
      deload: session.deload,
      sessionMinutes: plan.sessionMinutes,
    }),
    sets: item.prescription.sets,
  }
  const history = await exerciseHistory(exerciseId, 2, d)
  const target = nextTarget({
    exercise: e,
    prescription,
    experience: plan.experience,
    units,
    history,
    deload: session.deload,
    canUse: () => false, // a manual swap never auto-promotes mid-workout
  })
  // Modify the stored row, not the caller's snapshot, so a +Set made a moment ago survives.
  await d.sessions
    .where('id')
    .equals(session.id)
    .modify((row) => {
      row.items = row.items.map((i) =>
        i.slotId === slotId
          ? // Added or removed sets are the user's choice for the slot: they survive a swap.
            { ...i, exerciseId, prescription, target, graduatedFrom: undefined }
          : i,
      )
    })
}

export async function finishSession(sessionId: string, d: AppDB = defaultDb, now = Date.now()) {
  await d.transaction('rw', [d.sessions, d.sets, d.plans, d.profile], async () => {
    const session = await d.sessions.get(sessionId)
    if (!session) return
    await d.sessions.update(sessionId, { status: 'done', endedAt: now, restEndsAt: null })
    // A ladder graduation becomes permanent only once the harder exercise was actually trained:
    // discarding undoes nothing, and an at-home session only updates the slot it came from.
    const sets = await d.sets.where('sessionId').equals(sessionId).toArray()
    const trained = session.items.filter(
      (i) =>
        i.graduatedFrom !== undefined &&
        sets.some(
          (x) => x.kind === 'work' && x.slotId === i.slotId && x.exerciseId === i.exerciseId,
        ),
    )
    // At-home sessions use today's kit, not the user's usual kit: never promote the plan from one.
    if (trained.length === 0 || session.atHome !== null) return
    const plan = await d.plans.get(session.planId)
    if (!plan) return
    const profile = await d.profile.get('me')
    await d.plans.put({
      ...plan,
      days: plan.days.map((day) => ({
        ...day,
        slots: day.slots.map((sl) => {
          const g = trained.find(
            (i) =>
              i.slotId === sl.id &&
              i.graduatedFrom === sl.exerciseId &&
              hasExercise(i.exerciseId) &&
              profile !== undefined &&
              candidates(sl.region, sl.role, contextFrom(profile)).some(
                (e) => e.id === i.exerciseId,
              ),
          )
          // The graduation replaces whatever was there, including a user swap: it is now a ladder
          // step (kit-bound), not a permanent personal choice.
          return g ? { ...sl, exerciseId: g.exerciseId, graduated: true, swapped: false } : sl
        }),
      })),
    })
  })
  // The workout is saved at this point; a failure past here must say so, not hide it.
  try {
    await advanceBlock(sessionId, d, now)
  } catch (cause) {
    throw new PlanUpdateError(cause)
  }
}

/** The workout was saved, but moving the plan on to its next block failed. */
export class PlanUpdateError extends Error {
  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause), { cause })
    this.name = 'PlanUpdateError'
  }
}

/** A user-facing sentence for a failed finish (the workout may or may not be saved). */
export function finishErrorText(e: unknown): string {
  return e instanceof PlanUpdateError
    ? `Workout saved. Updating the plan for the next block failed (${e.message}); it is retried the next time you open the app.`
    : `Workout save nahi hua (${e instanceof Error ? e.message : String(e)}). Please try again.`
}

/** Share of rated exercises in a block that may be "fail" for the block to count as recovered. */
export const RECOVERED_FAIL_SHARE = 0.25

let advancing: Promise<unknown> = Promise.resolve()

/**
 * After the session that completes a training block (ADR-026): if the lifter recovered, the next
 * block trains more, up to the research max, but only if the sessions have room for it (see
 * `nextVolumeStep`). The plan is rebuilt through the normal path, so swaps, graduations and the
 * block position all carry over. Calls run one at a time, so a double-tapped finish can't rebuild
 * twice.
 */
export function advanceBlock(
  sessionId: string,
  d: AppDB = defaultDb,
  now = Date.now(),
): Promise<boolean> {
  const run = advancing.then(() => advanceBlockNow(sessionId, d, now))
  advancing = run.catch(() => undefined)
  return run
}

async function advanceBlockNow(sessionId: string, d: AppDB, now: number): Promise<boolean> {
  const session = await d.sessions.get(sessionId)
  const plan = await getActivePlan(d)
  const profile = await getProfile(d)
  if (!session || session.status !== 'done' || !plan || !profile) return false
  if (session.planId !== plan.id) return false
  const done = await doneCount(plan.id, d)
  const pos = blockPosition(plan, done)
  if (!pos.blockJustCompleted) return false
  const step = plan.volumeStep ?? 0
  if (step >= maxVolumeStep(contextFrom(profile))) return false
  const total = done + (plan.carriedSessions ?? 0)
  const blockLen = plan.days.length * (plan.loadingWeeks + 1)
  // An early ("I'm wrecked") deload inside this block means it was not recovered from.
  if (plan.manualDeloadAt !== undefined && plan.manualDeloadAt >= total - blockLen) return false
  // The block is the last `blockLen` finished sessions, whichever plan they were on: a rebuild
  // in the middle of a block (body weight, clearance) carries the block, so it carries the
  // evidence too.
  const block = (await d.sessions.where('status').equals('done').toArray())
    .sort((a, b) => (b.endedAt ?? b.startedAt) - (a.endedAt ?? a.startedAt))
    .slice(0, Math.min(blockLen, total))
  const loading = block.filter((s) => !s.deload)
  const rated = loading.filter((s) => Object.keys(s.effort).length > 0)
  // No evidence, no raise: at least half of the loading sessions must have effort ratings.
  if (loading.length === 0 || rated.length * 2 < loading.length) return false
  const efforts = rated.flatMap((s) => Object.values(s.effort))
  const fails = efforts.filter((e) => e === 'fail').length
  if (fails / efforts.length >= RECOVERED_FAIL_SHARE) return false
  const up = nextVolumeStep(profile, step)
  if (!up) return false
  await saveProfileAndPlan(profile, d, now, {
    volumeStep: up.step,
    raised: { by: sessionId, sets: up.addedSets },
  })
  return true
}

/**
 * Finishing saves the workout, then moves the plan on at a block boundary, in two steps. If
 * the app is killed in between, the raise would be lost for good: on launch, re-run the second
 * step for the latest finished workout. advanceBlock is idempotent (it does nothing once the
 * plan has moved on, or when the block doesn't qualify), so this is safe to call every launch.
 */
export async function resumePendingAdvance(d: AppDB = defaultDb, now = Date.now()) {
  const last = await d.sessions
    .orderBy('startedAt')
    .reverse()
    .filter((s) => s.status === 'done')
    .first()
  if (last) await advanceBlock(last.id, d, now)
}

/**
 * Rebuilds the plan from a profile edit. A block raise still pending (the finish's plan update
 * failed or was cut short) is completed first: the rebuild would otherwise throw it away.
 */
export async function rebuildPlan(profile: Profile, d: AppDB = defaultDb, now = Date.now()) {
  await resumePendingAdvanceSafely(d, now)
  // While blocked (unwell, waiting for a doctor), the weeks it kept them from training are
  // paused, not counted against the streak. Paused on every rebuild during the block, not only
  // when it lifts: re-saving the health answers resets screenedAt, which would lose the start.
  const before = await getProfile(d)
  if (before && planBlocker(before) !== null)
    await pauseBlockedWeeks(before.health.screenedAt, d, now)
  return saveProfileAndPlan(profile, d, now)
}

/**
 * Best effort before a person's own action (a profile edit, "I'm better now", an early
 * deload): a failing raise must never block that action. The launch-time call retries it.
 */
async function resumePendingAdvanceSafely(d: AppDB, now: number) {
  // Two tries. If storage fails both times, the person's action still goes ahead and that one
  // block's raise is forgone: after a rebuild or a deload there is nothing left to retry
  // against (OVERNIGHT_LOG, pass 31). Losing one +1-set step beats blocking a health update.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await resumePendingAdvance(d, now)
      return
    } catch {
      // try once more
    }
  }
}

/**
 * The workout finished in the last `within` ms, if any. Finishing makes the live "active
 * workout" disappear before the finish handler has navigated to its summary; whoever notices
 * first must send the person to that summary, not home.
 */
export async function justFinished(
  d: AppDB = defaultDb,
  now = Date.now(),
  within = 10_000,
): Promise<SessionRow | undefined> {
  const last = await d.sessions
    .orderBy('startedAt')
    .reverse()
    .filter((s) => s.status === 'done')
    .first()
  return last?.endedAt != null && now - last.endedAt >= 0 && now - last.endedAt < within
    ? last
    : undefined
}

// Sessions this tab discarded. Session ids are never reused, so one listed here is gone for good,
// even in the beat before the live query that feeds the app's `active` sees the delete (pass 70).
const discarded = new Set<string>()
export const wasDiscarded = (sessionId: string) => discarded.has(sessionId)

export async function discardSession(sessionId: string, d: AppDB = defaultDb) {
  await d.transaction('rw', [d.sets, d.sessions], async () => {
    await d.sets.where('sessionId').equals(sessionId).delete()
    await d.sessions.delete(sessionId)
  })
  discarded.add(sessionId)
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
  const week = weekKey(now)
  await d.transaction('rw', [d.weekFlags], async () => {
    // An old tab may have written this week in the v1 shape (a timestamp key): the person's new
    // choice replaces it, rather than sitting beside it (ADR-003).
    await d.weekFlags.filter((f) => typeof f.week !== 'string' && weekOf(f) === week).delete()
    await d.weekFlags.put({ week, reason })
  })
}

/**
 * The weeks the app itself kept someone from training (unwell, or waiting for a doctor) never
 * break their streak (ADR-009): called when the block lifts, it pauses every week since the
 * health answer that caused it (capped at a year). A reason the person chose is kept.
 */
export async function pauseBlockedWeeks(since: number, d: AppDB = defaultDb, now = Date.now()) {
  const from = Math.max(since, addDays(now, -365))
  const weeks = new Set<string>()
  for (let t = weekStart(from); t <= now; t = addDays(t, 7)) weeks.add(weekKey(t))
  weeks.add(weekKey(now))
  await d.transaction('rw', [d.weekFlags], async () => {
    // Read through weekOf: a pause an old tab wrote in the v1 shape still counts as chosen.
    const had = new Set((await d.weekFlags.toArray()).map(weekOf))
    await d.weekFlags.bulkAdd(
      [...weeks].filter((w) => !had.has(w)).map((week) => ({ week, reason: 'sick' as const })),
    )
  })
}

export async function nextCopy(
  moment: Moment,
  ctx: CopyContext,
  d: AppDB = defaultDb,
  rand = Math.random(),
): Promise<string | null> {
  return (await nextCopyLine(moment, ctx, d, rand))?.text ?? null
}

/**
 * nextCopy, plus the same line with no name in it ("Aashiq" for {name}), for words that leave
 * the device: the story card must never carry the nickname (ADR-029).
 */
export async function nextCopyLine(
  moment: Moment,
  ctx: CopyContext,
  d: AppDB = defaultDb,
  rand = Math.random(),
): Promise<{ text: string; nameless: string } | null> {
  // The copy bank (some 360 lines) loads on first use, keeping ~10 KB out of the initial download
  // (it is precached for offline use like every other chunk).
  const [{ pickLine, render }, state] = await Promise.all([
    import('../core/copy/pick.ts'),
    d.copyState.get(moment),
  ])
  const pick = pickLine(moment, ctx, state?.recent ?? [], rand)
  if (!pick) return null
  await d.copyState.put({ moment, recent: pick.recent })
  return { text: pick.text, nameless: render(pick.line.t, { ...ctx, name: '' }) }
}

/** The only reliable erase on the web: delete the whole database, then start fresh. */
export async function deleteAllData(d: AppDB = defaultDb) {
  await d.delete()
  forgetLocalState() // a letter or a ceremony must not outlive the history it described
  await d.open()
}
