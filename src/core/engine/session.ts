import type {
  EquipmentBase,
  EquipmentId,
  Plan,
  PlanDay,
  Prescription,
  Profile,
  RegionId,
  SlotRole,
} from '../types.ts'
import { candidates, cautionJoints, exclusionReason, exercise, hasExercise } from './candidates.ts'
import { contextFrom, equipmentFor, type EngineContext } from './context.ts'
import {
  generalWarmup,
  pairRoundMinutes,
  prescribe,
  setMinutes,
  slotOverhead,
} from './prescribe.ts'
import { needsWeights, practical, withoutHalfPairs } from './superset.ts'

export interface BlockPosition {
  /** 0-based training block (mesocycle) number. */
  block: number
  /** 0-based week within the block; equals loadingWeeks during the deload week. */
  week: number
  deload: boolean
  /** Next day in rotation (index into plan.days). */
  dayIndex: number
  /** True when `done` sessions just completed a whole block. */
  blockJustCompleted: boolean
}

/**
 * Where the user is in their plan, from the number of completed sessions on it (ADR-008).
 * Missing a calendar day never skips a workout or brings a deload early.
 */
export function blockPosition(plan: Plan, doneOnThisPlan: number): BlockPosition {
  const done = doneOnThisPlan + (plan.carriedSessions ?? 0)
  const d = plan.days.length
  const blockLen = d * (plan.loadingWeeks + 1)
  const dayIndex = done % d
  const manual = plan.manualDeloadAt
  if (manual !== undefined && done >= manual) {
    // The early deload ends the block it started in; blocks already finished still count.
    // Older plans have no stored block: then blocks so far started on multiples of blockLen.
    const cut = plan.manualDeloadBlock ?? Math.floor(manual / blockLen)
    if (done < manual + d) {
      return {
        block: cut,
        week: plan.loadingWeeks,
        deload: true,
        dayIndex,
        blockJustCompleted: false,
      }
    }
    const n = done - manual - d
    const week = Math.floor((n % blockLen) / d)
    return {
      block: cut + 1 + Math.floor(n / blockLen),
      week,
      deload: week === plan.loadingWeeks,
      dayIndex,
      blockJustCompleted: n === 0 || (n > 0 && n % blockLen === 0),
    }
  }
  const week = Math.floor((done % blockLen) / d)
  return {
    block: Math.floor(done / blockLen),
    week,
    deload: week === plan.loadingWeeks,
    dayIndex,
    blockJustCompleted: done > 0 && done % blockLen === 0,
  }
}

export interface PlannedExercise {
  slotId: string
  region: RegionId
  role: SlotRole
  exerciseId: string
  prescription: Prescription
  /** Superset label shared with exactly one other item of the session. */
  superset?: string
}

export interface SessionPlan {
  items: PlannedExercise[]
  /** Regions dropped today because nothing fits the equipment override. */
  skipped: RegionId[]
}

export interface SessionOptions {
  week: number
  deload: boolean
  /** "Aaj ghar pe": train today with different equipment, keeping the day's regions. */
  equipment?: { base: EquipmentBase; extras: EquipmentId[] }
}

/** Builds today's exercise list from a plan day, re-picking exercises for an equipment override. */
export function sessionPlan(
  plan: Plan,
  day: PlanDay,
  profile: Profile,
  opts: SessionOptions,
): SessionPlan {
  const base = contextFrom(profile)
  const ctx: EngineContext = opts.equipment
    ? {
        ...base,
        base: opts.equipment.base,
        equipment: equipmentFor(opts.equipment.base, opts.equipment.extras),
      }
    : base
  const items: PlannedExercise[] = []
  const skipped: RegionId[] = []
  const used = new Set<string>()

  for (const slot of day.slots) {
    const current = hasExercise(slot.exerciseId) ? exercise(slot.exerciseId) : undefined
    const pick =
      current && exclusionReason(current, ctx) === null && !used.has(current.id)
        ? current
        : candidates(slot.region, slot.role, ctx).find((e) => !used.has(e.id))
    if (!pick) {
      skipped.push(slot.region)
      continue
    }
    used.add(pick.id)
    items.push({
      slotId: slot.id,
      region: slot.region,
      role: slot.role,
      exerciseId: pick.id,
      ...(slot.pair ? { superset: slot.pair } : {}),
      prescription: prescribe(pick, slot.role, slot.sets, {
        goal: plan.goal,
        experience: plan.experience,
        modes: plan.modes,
        week: opts.week,
        deload: opts.deload,
        sessionMinutes: plan.sessionMinutes,
        caution: cautionJoints(pick, ctx.injuries).length > 0,
      }),
    })
  }
  const today = withoutHalfPairs(withoutImpracticalPairs(items, ctx.base))
  // At home the re-picked exercises can cost more time than the gym ones the day was budgeted
  // on (a one-side-at-a-time row for a pull-up, a pair that must be split): trim sets until the
  // session fits again, the biggest non-main slot first, never below one set.
  return { items: opts.equipment ? fitted(today, plan, ctx) : today, skipped }
}

/** Minutes of work a session takes, timed exactly as the generator times a day (no warm-up). */
export function plannedMinutes(
  items: readonly PlannedExercise[],
  goal: Plan['goal'],
  sessionMinutes: number,
): number {
  const straight = (x: PlannedExercise, sets: number) =>
    sets * setMinutes(x.prescription.type, goal, sessionMinutes, exercise(x.exerciseId).unilateral)
  let sum = 0
  const counted = new Set<string>()
  for (const x of items) {
    if (counted.has(x.slotId)) continue
    counted.add(x.slotId)
    sum += slotOverhead(x.prescription.type, sessionMinutes)
    const p = x.superset
      ? items.find((y) => y.superset === x.superset && y.slotId !== x.slotId)
      : undefined
    if (!p) {
      sum += straight(x, x.prescription.sets)
      continue
    }
    counted.add(p.slotId)
    const rounds = Math.min(x.prescription.sets, p.prescription.sets)
    const timed = (y: PlannedExercise) => ({
      type: y.prescription.type,
      uni: exercise(y.exerciseId).unilateral,
    })
    sum +=
      slotOverhead(p.prescription.type, sessionMinutes) +
      rounds * pairRoundMinutes(timed(x), timed(p), goal, sessionMinutes) +
      straight(x, x.prescription.sets - rounds) +
      straight(p, p.prescription.sets - rounds)
  }
  return sum
}

function fitted(
  items: readonly PlannedExercise[],
  plan: Plan,
  ctx: EngineContext,
): PlannedExercise[] {
  const budget = plan.sessionMinutes - generalWarmup(plan.sessionMinutes, ctx.modes.older)
  let out = [...items]
  for (let guard = 0; guard < 60; guard++) {
    if (plannedMinutes(out, plan.goal, plan.sessionMinutes) <= budget) break
    // Accessories give way first, then secondary compounds, main lifts last; within a rank, the
    // slot with the most sets (a day's only back compound must not drop to 1 set while a calf
    // raise keeps 2, pass 45).
    const rank = { accessory: 0, secondary: 1, main: 2 } as const
    const trim = [...out]
      .filter((x) => x.prescription.sets > 1)
      .sort((a, b) => rank[a.role] - rank[b.role] || b.prescription.sets - a.prescription.sets)[0]
    if (!trim) break
    out = out.map((x) =>
      x === trim ? { ...x, prescription: { ...x.prescription, sets: x.prescription.sets - 1 } } : x,
    )
  }
  return out
}

/**
 * "Aaj ghar pe" re-picks exercises for today's kit, which can turn a fine gym pair into two
 * loaded halves at home. Such a pair trains as straight sets today.
 */
function withoutImpracticalPairs(
  items: readonly PlannedExercise[],
  base: EquipmentBase,
): PlannedExercise[] {
  const bad = new Set<string>()
  for (const a of items) {
    const label = a.superset
    if (label === undefined || bad.has(label)) continue
    const b = items.find((x) => x.superset === label && x.slotId !== a.slotId)
    if (!b) continue
    const slot = (x: PlannedExercise) => ({
      region: x.region,
      role: x.role,
      type: x.prescription.type,
      loaded: needsWeights(exercise(x.exerciseId)),
    })
    if (!practical(slot(a), slot(b), base)) bad.add(label)
  }
  return items.map((x) => {
    if (x.superset === undefined || !bad.has(x.superset)) return x
    const { superset: _drop, ...rest } = x
    return rest
  })
}
