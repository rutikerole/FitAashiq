import { EXERCISES } from '../data/exercises.ts'
import { REGIONS, region as regionInfo } from '../data/regions.ts'
import type {
  DayKind,
  EquipmentBase,
  EquipmentId,
  ExerciseDef,
  ExerciseType,
  Note,
  Plan,
  Profile,
  ReasonId,
  RegionId,
  SlotRole,
  WarningId,
} from '../types.ts'
import { candidates, exclusionReason, guaranteed, score } from './candidates.ts'
import { addInto, type Coverage } from './coverage.ts'
import { contextFrom, type EngineContext } from './context.ts'
import {
  exerciseType,
  generalWarmup,
  LOADING_WEEKS,
  pairRoundMinutes,
  setMinutes,
  slotOverhead,
} from './prescribe.ts'
import { chooseSplit, DAY_MENUS } from './split.ts'
import { needsWeights, pairLabel, pairUp, supersetsAllowed } from './superset.ts'
import { groupSets, maxVolumeStep, regionTargets } from './volume.ts'

/** 3: default picks and slot ids are made in creation order (stable through volume raises). */
export const ENGINE_VERSION = 3

/** Fallbacks when a main region has no valid exercise for this person. */
const SIBLING: Partial<Record<RegionId, RegionId[]>> = {
  chest_upper: ['chest_mid'],
  chest_mid: ['chest_upper'],
  lats: ['upper_back'],
  upper_back: ['lats'],
  delt_front: ['chest_mid', 'chest_upper'],
  hamstrings_hip: ['glute_max', 'hamstrings_knee'],
  quads: ['glute_max'],
}

/** Per-slot and per-session limits that stop the allocator from stacking one region. */
export const LIMITS = {
  minSets: 2,
  mainStartSets: 3,
  maxSets: 4,
  maxSetsAdvancedMain: 5,
  maxSlotsPerRegionPerDay: 2,
  maxDirectSetsPerRegionPerDay: 6,
}

/**
 * Session size limits. `stations` counts a superset pair once (one trip, one warm-up rhythm);
 * `exercises` counts every exercise. Without supersets the two are the same number.
 */
export function sessionLimits(ctx: EngineContext): { exercises: number; stations: number } {
  const byExperience = { beginner: 6, intermediate: 8, advanced: 9 }[ctx.experience]
  const byMinutes = { 30: 4, 45: 5, 60: 7, 75: 8, 90: 9 }[ctx.minutes]
  const cap = ctx.modes.youth || ctx.modes.senior ? 6 : byExperience
  const stations = Math.min(cap, byMinutes)
  return { stations, exercises: supersetsAllowed(ctx) ? Math.min(cap, byMinutes + 2) : stations }
}

/** Exercises per session: by experience and by session length, whichever is lower. */
export function maxExercises(ctx: EngineContext): number {
  return sessionLimits(ctx).exercises
}

const ROLE_RANK: Record<SlotRole, number> = { main: 0, secondary: 1, accessory: 2 }
const TYPE_RANK: Record<ExerciseType, number> = {
  heavy: 0,
  compound: 1,
  bodyweight: 2,
  isolation: 3,
  timed: 4,
}

/**
 * Session order (RESEARCH §A.7): main lifts first, then compounds, then isolation; then each
 * superset partner moves up to sit right after its first exercise. Both the time budget and the
 * final plan use this one function, so the plan never costs more time than was budgeted.
 */
function orderDay<
  S extends {
    role: SlotRole
    type: ExerciseType
    menuIndex: number
    region: RegionId
    loaded: boolean
  },
>(
  slots: readonly S[],
  supersets: boolean,
  base: EquipmentBase,
): { order: S[]; partner: Map<S, S> } {
  const sorted = [...slots].sort(
    (a, b) =>
      ROLE_RANK[a.role] - ROLE_RANK[b.role] ||
      TYPE_RANK[a.type] - TYPE_RANK[b.type] ||
      a.menuIndex - b.menuIndex,
  )
  const partner = new Map<S, S>()
  if (!supersets) return { order: sorted, partner }
  for (const [i, j] of pairUp(sorted, base)) {
    const a = sorted[i]
    const b = sorted[j]
    if (!a || !b) continue
    partner.set(a, b)
    partner.set(b, a)
  }
  const order: S[] = []
  for (const s of sorted) {
    if (order.includes(s)) continue
    order.push(s)
    const p = partner.get(s)
    if (p && !order.includes(p)) order.push(p)
  }
  return { order, partner }
}

interface WorkSlot {
  region: RegionId
  role: SlotRole
  sets: number
  options: ExerciseDef[]
  g: Coverage
  type: ExerciseType
  uni: boolean
  /** The budgeted exercise needs weights (home pairing keeps one half free of them). */
  loaded: boolean
  menuIndex: number
  /** Creation order. Allocation is staged and additive, so a higher volume step's slots extend
   *  a lower step's in this order: picks and ids made in it stay put through a raise. */
  seq: number
}

interface WorkDay {
  kind: DayKind
  slots: WorkSlot[]
}

export interface GenerateOptions {
  id: string
  now: number
  /** Training blocks of added volume earned so far (ADR-026); clamped to what this person can use. */
  volumeStep?: number
}

/** Deterministic, explainable plan generation (ADR-005). Same profile in → same plan out. */
export function generatePlan(profile: Profile, opts: GenerateOptions): Plan {
  const ctx = contextFrom(profile)
  const { split, kinds } = chooseSplit(ctx.days, ctx.experience)
  const volumeStep = Math.min(Math.max(0, Math.floor(opts.volumeStep ?? 0)), maxVolumeStep(ctx))
  // Earned volume is added on top, stage by stage (ADR-026): the plan for step k is the plan for
  // step k − 1 plus whatever more fits, so a step can never take sets away from any muscle.
  const stages = Array.from({ length: volumeStep + 1 }, (_, k) => regionTargets(ctx, k))
  const startTargets = stages[0] ?? regionTargets(ctx)
  const targets = stages[stages.length - 1] ?? startTargets
  const capacity = ctx.minutes - generalWarmup(ctx.minutes, ctx.modes.older)
  const days: WorkDay[] = kinds.map((kind) => ({ kind, slots: [] }))
  const limits = sessionLimits(ctx)
  const supersets = supersetsAllowed(ctx)

  const optionCache = new Map<string, ExerciseDef[]>()
  const options = (r: RegionId, role: SlotRole) => {
    const key = `${r}|${role}`
    let list = optionCache.get(key)
    if (!list) {
      list = candidates(r, role, ctx)
      optionCache.set(key, list)
    }
    return list
  }

  const straight = (s: WorkSlot, sets: number) =>
    sets * setMinutes(s.type, ctx.goal, ctx.minutes, s.uni)
  const minutesOf = (day: WorkDay) => {
    const { partner } = orderDay(day.slots, supersets, ctx.base)
    let sum = 0
    const counted = new Set<WorkSlot>()
    for (const s of day.slots) {
      if (counted.has(s)) continue
      counted.add(s)
      sum += slotOverhead(s.type, ctx.minutes)
      const p = partner.get(s)
      if (!p) {
        sum += straight(s, s.sets)
        continue
      }
      counted.add(p)
      const rounds = Math.min(s.sets, p.sets)
      sum +=
        slotOverhead(p.type, ctx.minutes) +
        rounds * pairRoundMinutes(s, p, ctx.goal, ctx.minutes) +
        straight(s, s.sets - rounds) +
        straight(p, p.sets - rounds)
    }
    return sum
  }
  /** Pairs share a station, so a day with supersets has fewer stations than exercises. */
  const fits = (day: WorkDay) =>
    day.slots.length <= limits.exercises &&
    day.slots.length - orderDay(day.slots, supersets, ctx.base).partner.size / 2 <=
      limits.stations &&
    minutesOf(day) <= capacity

  const maxSets = (s: WorkSlot) =>
    s.role === 'main' && ctx.experience === 'advanced' ? LIMITS.maxSetsAdvancedMain : LIMITS.maxSets

  const directOnDay = (day: WorkDay, r: RegionId) =>
    day.slots.filter((s) => s.region === r).reduce((n, s) => n + s.sets, 0)

  let created = 0
  function openSlot(dayIndex: number, r: RegionId, sets: number, roleOverride?: SlotRole): boolean {
    const day = days[dayIndex]
    if (!day) return false
    const menuIndex = DAY_MENUS[day.kind].findIndex((m) => m.region === r)
    const item = DAY_MENUS[day.kind][menuIndex]
    if (!item) return false
    const existing = day.slots.filter((s) => s.region === r)
    if (day.slots.length >= limits.exercises) return false
    if (existing.length >= LIMITS.maxSlotsPerRegionPerDay) return false
    if (directOnDay(day, r) + sets > LIMITS.maxDirectSetsPerRegionPerDay) return false
    // A second slot for the same region on one day is an accessory (e.g. leg extension after
    // squats), never a second heavy compound.
    const role: SlotRole = existing.length > 0 ? 'accessory' : (roleOverride ?? item.role)
    let list = options(r, role)
    let finalRole = role
    if (list.length === 0 && role === 'main') {
      list = options(r, 'secondary')
      finalRole = 'secondary'
    }
    const first = list[0]
    if (!first) return false
    if (existing.length > 0 && list.length < 2) return false // same day needs a different exercise
    // A second slot for this region today cannot reuse the first slot's exercise: budget it on
    // its first option that is not the first slot's default, which is what it will be given.
    const taken = new Set(existing.map((x) => x.options[0]?.id))
    const timing = existing.length > 0 ? (list.find((e) => !taken.has(e.id)) ?? first) : first
    day.slots.push({
      region: r,
      role: finalRole,
      sets,
      options: list,
      g: guaranteed(list),
      type: exerciseType(timing, finalRole),
      uni: timing.unilateral,
      loaded: needsWeights(timing),
      menuIndex,
      seq: created,
    })
    if (fits(day)) {
      created += 1
      return true
    }
    day.slots.pop()
    return false
  }

  // 1. Seed each day with its main lifts. Short sessions start them at 2 sets so more regions fit.
  //    In short sessions only the first main lift is "heavy"; the others run as compounds with
  //    shorter rests, so a 30-minute session still trains legs, a push and a pull.
  const roomy = capacity >= 50
  const startSets = roomy ? LIMITS.mainStartSets : LIMITS.minSets
  days.forEach((day, i) => {
    let mains = 0
    for (const item of DAY_MENUS[day.kind]) {
      if (item.role !== 'main') continue
      const role: SlotRole = roomy || mains === 0 ? 'main' : 'secondary'
      // If nothing trains this region with the user's kit, train its sibling instead, so a
      // bodyweight day never loses its push or its pull (e.g. no lat option → rows).
      const regions = [item.region, ...(SIBLING[item.region] ?? [])]
      for (const r of regions) {
        if (openSlot(i, r, startSets, role) || openSlot(i, r, LIMITS.minSets, role)) {
          mains += 1
          break
        }
        if (options(r, 'accessory').length > 0) break // region exists but did not fit: no fallback
      }
    }
  })

  // 2. Repeatedly give one more set to the region with the largest weighted deficit.
  const required = REGIONS.filter((r) => !r.indirectOk && (targets[r.id] ?? 0) > 0)
  const hostDays = (r: RegionId) =>
    days
      .map((d, i) => ({ d, i }))
      .filter(({ d }) => DAY_MENUS[d.kind].some((m) => m.region === r))
      .map(({ i }) => i)

  function tryAdd(r: RegionId): boolean {
    const hosts = hostDays(r)
    if (hosts.length === 0) return false
    const withR = new Set(hosts.filter((i) => days[i]?.slots.some((s) => s.region === r)))
    const byFreeTime = (a: number, b: number) => {
      const da = days[a]
      const db = days[b]
      return (da && db ? minutesOf(da) - minutesOf(db) : 0) || a - b
    }
    const fresh = hosts.filter((i) => !withR.has(i)).sort(byFreeTime)

    // Frequency first: each region on ≥ 2 days when the split allows (RESEARCH §A.2).
    if (withR.size < Math.min(2, hosts.length)) {
      for (const i of fresh) if (openSlot(i, r, LIMITS.minSets)) return true
    }
    // Then grow the smallest existing slot.
    const existing = days
      .flatMap((d, i) => d.slots.filter((s) => s.region === r).map((s) => ({ s, i, d })))
      .sort((a, b) => a.s.sets - b.s.sets || a.i - b.i)
    for (const { s, d } of existing) {
      if (s.sets >= maxSets(s)) continue
      if (directOnDay(d, r) + 1 > LIMITS.maxDirectSetsPerRegionPerDay) continue
      s.sets += 1
      if (fits(d)) return true
      s.sets -= 1
    }
    // Then spread to another day, then (experienced lifters) a second variation on the same day.
    for (const i of fresh) if (openSlot(i, r, LIMITS.minSets)) return true
    if (ctx.experience !== 'beginner') {
      for (const { i } of existing) if (openSlot(i, r, LIMITS.minSets)) return true
    }
    return false
  }

  let setsAtStart = 0
  stages.forEach((stage, k) => {
    for (let guard = 0; guard < 500; guard++) {
      const cov = coverageOf(days)
      const needs = required
        .map((r) => {
          const target = stage[r.id] ?? 0
          const deficit = target - (cov[r.id] ?? 0)
          return { r, score: (deficit / target) * r.priority, deficit }
        })
        .filter((n) => n.deficit > 0.01)
        .sort((a, b) => b.score - a.score)
      if (!needs.some((n) => tryAdd(n.r.id))) break
    }
    if (k === 0) setsAtStart = totalSets(days)
  })

  // 3. Order each session and label its superset pairs (A, B, …).
  const pairOf = new Map<WorkSlot, string>()
  for (const day of days) {
    const { order, partner } = orderDay(day.slots, supersets, ctx.base)
    day.slots = order
    let n = 0
    for (const s of order) {
      const p = partner.get(s)
      if (!p || pairOf.has(s)) continue
      const label = pairLabel(n++)
      pairOf.set(s, label)
      pairOf.set(p, label)
    }
  }

  // 4. Default picks: vary the exercise for a region across the week when an almost-as-good
  //    option exists (within 1 ranking point), never repeat within a day. Picked, and numbered,
  //    in creation order, not display order: a raise adds slots after the existing ones, so
  //    every existing slot keeps its id and its exercise (ADR-026). In display order a new slot
  //    sorted ahead of an old one took its pick, and sometimes its id.
  const usedInWeek = new Map<RegionId, Set<string>>()
  const usedOnDay = days.map(() => new Set<string>())
  const countOnDay = days.map(() => new Map<RegionId, number>())
  const picked = new Map<WorkSlot, { id: string; exerciseId: string }>()
  const creation = days
    .flatMap((day, di) => day.slots.map((s) => ({ s, di })))
    .sort((a, b) => a.s.seq - b.s.seq)
  for (const { s, di } of creation) {
    const usedToday = usedOnDay[di] ?? new Set<string>()
    const counters = countOnDay[di] ?? new Map<RegionId, number>()
    const week = usedInWeek.get(s.region) ?? new Set<string>()
    const best = s.options[0] ? score(s.options[0], s.role, ctx) : 0
    // The session was timed on the first option: a default pick costs the same time (same
    // exercise type, same one-side-at-a-time flag), so the plan fits what was budgeted.
    const sameTime = (e: ExerciseDef) =>
      exerciseType(e, s.role) === s.type && e.unilateral === s.uni
    // A home superset was paired because this side needs no weights (ADR-025: one set of
    // dumbbells can't serve both). The pick must keep it that way, or the pair it was budgeted
    // in becomes one nobody can do at home (found by the property test, v2).
    const keepsPair = (e: ExerciseDef) =>
      !(ctx.base === 'home' && pairOf.has(s) && !s.loaded && needsWeights(e))
    const pick =
      s.options.find(
        (e) =>
          !usedToday.has(e.id) &&
          !week.has(e.id) &&
          sameTime(e) &&
          keepsPair(e) &&
          score(e, s.role, ctx) >= best - 1 &&
          e.level <= (s.options[0]?.level ?? 3) &&
          maxStress(e) <= maxStress(s.options[0]),
      ) ??
      s.options.find((e) => !usedToday.has(e.id) && sameTime(e) && keepsPair(e)) ??
      s.options.find((e) => !usedToday.has(e.id) && keepsPair(e)) ??
      s.options.find((e) => !usedToday.has(e.id)) ??
      s.options[0]
    if (!pick) throw new Error(`Slot without options: ${s.region}`)
    usedToday.add(pick.id)
    week.add(pick.id)
    usedInWeek.set(s.region, week)
    const n = (counters.get(s.region) ?? 0) + 1
    counters.set(s.region, n)
    picked.set(s, { id: `d${String(di + 1)}-${s.region}-${String(n)}`, exerciseId: pick.id })
  }
  const planDays = days.map((day, di) => ({
    id: `d${String(di + 1)}`,
    kind: day.kind,
    slots: day.slots.map((s) => {
      const p = picked.get(s)
      if (!p) throw new Error(`Unpicked slot: ${s.region}`)
      const pair = pairOf.get(s)
      return {
        id: p.id,
        region: s.region,
        role: s.role,
        sets: s.sets,
        exerciseId: p.exerciseId,
        swapped: false,
        ...(pair ? { pair } : {}),
      }
    }),
  }))

  const finalCov = coverageOf(days)
  return {
    id: opts.id,
    engineVersion: ENGINE_VERSION,
    createdAt: opts.now,
    split,
    goal: ctx.goal,
    experience: ctx.experience,
    days: planDays,
    daysPerWeek: ctx.days,
    sessionMinutes: ctx.minutes,
    loadingWeeks: LOADING_WEEKS[ctx.experience],
    targets,
    modes: ctx.modes,
    ...(volumeStep > 0 ? { volumeStep } : {}),
    reasons: reasonsFor(
      profile,
      ctx,
      split,
      days,
      capacity,
      days.map((d) => d.slots.filter((x) => pairOf.has(x)).length / 2),
      volumeStep,
      // What earned volume really delivers on top of the start-volume plan.
      totalSets(days) - setsAtStart,
    ),
    // "Less than ideal" means below the person's start volume: earned extra volume is a bonus,
    // never a reason to warn.
    warnings: warningsFor(ctx, startTargets, finalCov, hostDays),
  }
}

function maxStress(e: ExerciseDef | undefined): number {
  return e ? Math.max(0, ...Object.values(e.stress)) : 0
}

function totalSets(days: readonly { slots: readonly { sets: number }[] }[]): number {
  return days.reduce((n, d) => n + d.slots.reduce((m, s) => m + s.sets, 0), 0)
}

function coverageOf(days: readonly WorkDay[]): Coverage {
  const out: Coverage = {}
  for (const d of days) for (const s of d.slots) addInto(out, s.g, s.sets)
  return out
}

function reasonsFor(
  profile: Profile,
  ctx: EngineContext,
  split: Plan['split'],
  days: readonly WorkDay[],
  capacity: number,
  pairsPerDay: readonly number[],
  volumeStep: number,
  extraSets: number,
): Note<ReasonId>[] {
  const reasons: Note<ReasonId>[] = []
  const add = (id: ReasonId, params: Note<ReasonId>['params'] = {}) => reasons.push({ id, params })
  const totalSets = days.reduce((n, d) => n + d.slots.reduce((m, s) => m + s.sets, 0), 0)
  const exercises = days.reduce((n, d) => n + d.slots.length, 0)

  add('split', { split, days: ctx.days, experience: ctx.experience })
  if (profile.daysPerWeek > ctx.days)
    add(ctx.modes.youth || ctx.modes.senior ? 'age_days_cap' : 'beginner_days_cap', {
      asked: profile.daysPerWeek,
      days: ctx.days,
    })
  if (ctx.days >= 2) add('frequency', {})
  add('volume', {
    // The headline is the evidence-based start; earned volume is reported as delivered sets.
    sets: groupSets(ctx),
    goal: ctx.goal,
    experience: ctx.experience,
    ...(volumeStep > 0 && extraSets > 0 ? { extra: extraSets } : {}),
  })
  add('reps_effort', { goal: ctx.goal })
  add('progression', { experience: ctx.experience })
  add('deload', { weeks: LOADING_WEEKS[ctx.experience] })
  add('session_fit', {
    minutes: ctx.minutes,
    exercises: Math.round(exercises / days.length),
    sets: Math.round(totalSets / days.length),
    work: Math.round(capacity),
  })
  if (pairsPerDay.some((n) => n > 0))
    add('supersets', { min: Math.min(...pairsPerDay), max: Math.max(...pairsPerDay) })
  add('equipment', { base: ctx.base })
  if (ctx.injuries.size > 0) add('injuries', { joints: [...ctx.injuries].join(', ') })
  if (ctx.modes.youth) add('youth', {})
  if (ctx.modes.older) add('older', { senior: ctx.modes.senior ? 1 : 0 })
  if (ctx.modes.pregnancy) add('pregnancy', {})
  else if (ctx.modes.conservative) add('conservative', {})
  add('not_used', {})
  return reasons
}

function warningsFor(
  ctx: EngineContext,
  targets: Partial<Record<RegionId, number>>,
  cov: Coverage,
  hostDays: (r: RegionId) => number[],
): Note<WarningId>[] {
  const warnings: Note<WarningId>[] = []
  const short: string[] = []
  for (const r of REGIONS) {
    const target = targets[r.id] ?? 0
    if (r.indirectOk || target === 0) continue
    const primaries = EXERCISES.filter((e) => e.targets[r.id] === 1)
    const allowed = primaries.filter((e) => exclusionReason(e, ctx) === null)
    if (allowed.length === 0) {
      const equipmentOnly = primaries.some((e) => exclusionReason(e, ctx) === 'equipment')
      const blockedBySafety = primaries.some((e) => {
        const why = exclusionReason(e, ctx)
        return why !== null && why !== 'equipment'
      })
      warnings.push({
        id: equipmentOnly && !blockedBySafety ? 'no_option_equipment' : 'no_option_injury',
        params: { region: r.id, label: regionInfo(r.id).label },
      })
      continue
    }
    if (hostDays(r.id).length > 0 && (cov[r.id] ?? 0) < target * 0.5) short.push(r.label)
  }
  if (short.length > 0)
    warnings.push({
      id: 'time_tight',
      params: { regions: short.slice(0, 4).join(', '), count: short.length },
    })

  if (ctx.base !== 'gym') {
    const unlocks = (extra: EquipmentId) => {
      if (ctx.equipment.has(extra)) return 0
      const withExtra: EngineContext = { ...ctx, equipment: new Set([...ctx.equipment, extra]) }
      return REGIONS.filter(
        (r) =>
          !EXERCISES.some((e) => e.targets[r.id] === 1 && exclusionReason(e, ctx) === null) &&
          EXERCISES.some((e) => e.targets[r.id] === 1 && exclusionReason(e, withExtra) === null),
      ).length
    }
    const band = unlocks('band')
    if (band > 0) warnings.push({ id: 'band_unlocks', params: { count: band } })
    const bar = unlocks('pullup_bar')
    if (bar > 0) warnings.push({ id: 'pullup_bar_unlocks', params: { count: bar } })
  }
  return warnings
}
