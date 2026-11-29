import type {
  ExerciseDef,
  ExerciseType,
  Experience,
  Goal,
  PlanModes,
  Prescription,
  SlotRole,
} from '../types.ts'

/** Loading weeks before the deload week (RESEARCH §A.13.5). */
export const LOADING_WEEKS: Record<Experience, number> = {
  beginner: 6,
  intermediate: 5,
  advanced: 4,
}

/** Target reps-in-reserve by loading week, for compound work (RESEARCH §A.13.5). */
const RIR_BY_WEEK: Record<Experience, readonly number[]> = {
  beginner: [3, 3, 2, 2, 2, 1],
  intermediate: [3, 2, 2, 1, 1],
  advanced: [3, 2, 1, 1],
}

export const DELOAD_RIR = 4

export function exerciseType(e: ExerciseDef, role: SlotRole): ExerciseType {
  if (e.load === 'time') return 'timed'
  if (e.load === 'reps') return 'bodyweight'
  if (e.mechanic === 'isolation') return 'isolation'
  return role === 'main' ? 'heavy' : 'compound'
}

type GoalClass = 'hypertrophy' | 'strength' | 'general'
const goalClass = (g: Goal): GoalClass =>
  g === 'strength' ? 'strength' : g === 'general' ? 'general' : 'hypertrophy'

/** Reps and rest (seconds) by goal × type (RESEARCH §A.13.4). null reps = use the exercise's own range. */
const TABLE: Record<
  GoalClass,
  Record<ExerciseType, { reps: [number, number] | null; rest: number }>
> = {
  hypertrophy: {
    heavy: { reps: [6, 10], rest: 150 },
    compound: { reps: [8, 12], rest: 120 },
    isolation: { reps: null, rest: 75 },
    bodyweight: { reps: null, rest: 90 },
    timed: { reps: null, rest: 60 },
  },
  strength: {
    heavy: { reps: [3, 6], rest: 210 },
    compound: { reps: [6, 10], rest: 150 },
    isolation: { reps: null, rest: 90 },
    bodyweight: { reps: null, rest: 90 },
    timed: { reps: null, rest: 60 },
  },
  general: {
    heavy: { reps: [8, 12], rest: 120 },
    compound: { reps: [8, 15], rest: 90 },
    isolation: { reps: null, rest: 60 },
    bodyweight: { reps: null, rest: 75 },
    timed: { reps: null, rest: 45 },
  },
}

export interface PrescribeInput {
  goal: Goal
  experience: Experience
  modes: PlanModes
  /** 0-based loading week within the block. */
  week: number
  deload: boolean
  sessionMinutes: number
  /** The exercise loads a joint the user reported as injured: never heavy, never close to failure. */
  caution?: boolean
}

export function prescribe(
  e: ExerciseDef,
  role: SlotRole,
  sets: number,
  input: PrescribeInput,
): Prescription {
  const { goal, experience, modes, week, deload, sessionMinutes, caution = false } = input
  let type = exerciseType(e, role)
  if (caution && type === 'heavy') type = 'compound'
  const row = TABLE[goalClass(goal)][type]
  let [lo, hi] = row.reps ?? e.repRange
  // Pull-ups and dips in a main slot are rested like the compounds they are.
  const restType =
    type === 'bodyweight' && e.mechanic === 'compound' && role !== 'accessory' ? 'compound' : type
  let restSec = restSeconds(restType, goal, sessionMinutes)

  // RIR ramps across the block; isolation may go one closer to failure late in the block.
  const ramp = RIR_BY_WEEK[experience]
  let rir = ramp[Math.min(week, ramp.length - 1)] ?? 2
  const lateBlock = week >= ramp.length - 2
  if (type === 'isolation' && experience !== 'beginner' && lateBlock) rir = Math.max(0, rir - 1)
  if (goal === 'strength' && type === 'heavy') rir = Math.max(rir, 2)
  if (goal === 'general') rir = Math.max(rir, 2)

  // Safety (RESEARCH §A.13.9): youth, seniors, conservative mode and injured joints never grind.
  if (modes.youth) rir = Math.max(rir, 2)
  if (modes.older && type !== 'isolation') rir = Math.max(rir, 2)
  // 65+: nothing to failure, small isolation moves included (the late-block step took them to 0).
  if (modes.senior) rir = Math.max(rir, 2)
  if (modes.conservative || caution) rir = Math.max(rir, 3)
  if (modes.senior) restSec = Math.max(Math.min(restSec, 120), 90)
  if (e.load === 'weight') {
    // Rep floors cap relative load. They only make sense when there is a load to lighten; for
    // bodyweight moves a floor would force near-failure eccentrics instead.
    if (modes.youth) lo = Math.max(lo, experience === 'beginner' ? 10 : 8)
    if (modes.senior || modes.conservative || caution) lo = Math.max(lo, 8)
    if (hi < lo + 2) hi = lo + (type === 'heavy' ? 4 : 6)
  } else if (e.load === 'reps') {
    hi = Math.min(hi, 30)
    lo = Math.min(lo, hi)
  }

  if (deload) {
    return {
      type,
      sets: Math.max(1, Math.ceil(sets / 2)),
      range: [lo, lo],
      rir: DELOAD_RIR,
      restSec,
    }
  }
  return { type, sets, range: [lo, hi], rir, restSec }
}

/**
 * Minutes one working set costs: its prescribed rest plus ~35–45 s of work and setup
 * (RESEARCH §A.13.8). Uses the same rest table as the prescription, so the two never disagree.
 */
export function setMinutes(
  type: ExerciseType,
  goal: Goal,
  sessionMinutes: number,
  unilateral = false,
): number {
  return restSeconds(type, goal, sessionMinutes) / 60 + workMinutes(type, unilateral)
}

/** Time under the bar plus setup for one set, without rest. */
export function workMinutes(type: ExerciseType, unilateral = false): number {
  return (type === 'heavy' ? 0.75 : type === 'compound' ? 0.6 : 0.5) * (unilateral ? 1.8 : 1)
}

/** Walking from one superset station to the other. */
export const SUPERSET_TRANSITION_MIN = 0.25

export interface TimedSet {
  type: ExerciseType
  uni: boolean
}

/**
 * Minutes one superset round costs: a set of A, the walk, a set of B, then the longer of the two
 * rests (ADR-025). Each muscle still gets at least its own prescribed rest plus the other
 * exercise's set, and the logger uses exactly this rule, so plan time and gym time agree.
 */
export function pairRoundMinutes(
  a: TimedSet,
  b: TimedSet,
  goal: Goal,
  sessionMinutes: number,
): number {
  return (
    workMinutes(a.type, a.uni) +
    workMinutes(b.type, b.uni) +
    SUPERSET_TRANSITION_MIN +
    Math.max(restSeconds(a.type, goal, sessionMinutes), restSeconds(b.type, goal, sessionMinutes)) /
      60
  )
}

/** Short sessions trade a little rest for a complete session (still ≥ 90 s on compounds, §A.6). */
const REST_CAP_SHORT: Record<ExerciseType, number> = {
  heavy: 180,
  compound: 105,
  isolation: 60,
  bodyweight: 60,
  timed: 45,
}

export function restSeconds(type: ExerciseType, goal: Goal, sessionMinutes: number): number {
  const rest = TABLE[goalClass(goal)][type].rest
  if (sessionMinutes <= 30) return Math.min(rest, REST_CAP_SHORT[type])
  if (sessionMinutes <= 45)
    return Math.min(rest, type === 'heavy' ? 150 : type === 'compound' ? 105 : rest)
  return rest
}

/**
 * Specific warm-up plus the walk to the next station. Short sessions only ramp the heavy lift;
 * later compounds are already warm (RESEARCH §A.12).
 */
export function slotOverhead(type: ExerciseType, sessionMinutes = 60): number {
  const warmup = type === 'heavy' ? 3 : type === 'compound' && sessionMinutes > 45 ? 1.5 : 0
  return warmup + 0.75
}

export function generalWarmup(minutes: number, older: boolean): number {
  return (minutes <= 30 ? 3 : 5) + (older ? 2 : 0)
}
