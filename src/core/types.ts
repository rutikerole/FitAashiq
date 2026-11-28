// Domain types shared by the engine, storage and UI.
// Taxonomy contracts come from docs/research/SCHEMA.md (with the changes recorded in DECISIONS.md).

// ---------- Taxonomy ----------
export type RegionId =
  | 'chest_upper'
  | 'chest_mid'
  | 'chest_lower'
  | 'delt_front'
  | 'delt_side'
  | 'delt_rear'
  | 'lats'
  | 'upper_back'
  | 'traps'
  | 'lower_back'
  | 'biceps'
  | 'brachialis'
  | 'forearms'
  | 'triceps_long'
  | 'triceps_short'
  | 'quads'
  | 'hamstrings_hip'
  | 'hamstrings_knee'
  | 'glute_max'
  | 'glute_med'
  | 'adductors'
  | 'calves'
  | 'abs'
  | 'obliques'

export type MuscleGroup =
  | 'chest'
  | 'shoulders'
  | 'back'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'

export type EquipmentId =
  | 'barbell'
  | 'rack'
  | 'bench'
  | 'dumbbell'
  | 'kettlebell'
  | 'cable'
  | 'machine'
  | 'pullup_bar'
  | 'dip_bars'
  | 'band'

export type PatternId =
  | 'squat'
  | 'lunge'
  | 'hinge'
  | 'hip_thrust'
  | 'leg_curl'
  | 'leg_extension'
  | 'calf_raise'
  | 'hip_abduction'
  | 'hip_adduction'
  | 'back_extension'
  | 'push_horizontal'
  | 'push_incline'
  | 'push_decline'
  | 'push_vertical'
  | 'fly'
  | 'raise_lateral'
  | 'raise_front'
  | 'fly_rear'
  | 'pull_horizontal'
  | 'pull_vertical'
  | 'pullover'
  | 'shrug'
  | 'curl'
  | 'triceps_overhead'
  | 'triceps_extension'
  | 'wrist_curl'
  | 'core_flexion'
  | 'core_anti_extension'
  | 'core_rotation'
  | 'core_lateral'
  | 'carry'

export type JointId =
  'shoulder' | 'elbow' | 'wrist' | 'lower_back' | 'hip' | 'knee' | 'ankle' | 'neck'

/** What the user logs: kg × reps, reps (optionally + added kg), or seconds. */
export type LoadType = 'weight' | 'reps' | 'time'

export interface ExerciseDef {
  id: string
  name: string
  aliases?: string[]
  equipment: EquipmentId[]
  pattern: PatternId
  mechanic: 'compound' | 'isolation'
  /** Stimulus per hard set: 1 primary (exactly one region), 0.5 significant, 0.25 minor. */
  targets: Partial<Record<RegionId, 1 | 0.5 | 0.25>>
  level: 1 | 2 | 3
  /** 1 = notable load (caution when injured), 2 = provocative (hidden when injured). */
  stress: Partial<Record<JointId, 1 | 2>>
  load: LoadType
  unilateral: boolean
  repRange: [number, number]
  cues: string[]
  mistakes: string[]
  easier?: string
  harder?: string
}

// ---------- Profile ----------
export type Experience = 'beginner' | 'intermediate' | 'advanced'
export type Goal = 'muscle' | 'strength' | 'fat_loss' | 'recomp' | 'general'
export type Sex = 'male' | 'female' | 'unspecified'
export type EquipmentBase = 'gym' | 'home' | 'bodyweight'
export type SessionMinutes = 30 | 45 | 60 | 75 | 90

/** Only engine-relevant flags are stored, never the individual screening answers (ADR-010). */
export interface HealthFlags {
  /** Any "yes" on the screen: conservative mode until clearance is attested. */
  clearanceAdvised: boolean
  /** Chest pain or fainting: no plan until clearance is attested. */
  locked: boolean
  pregnant: boolean
  /** Acutely unwell: re-ask later. */
  unwell: boolean
  /** Epoch ms when the user attested medical clearance, if they did. */
  clearedAt: number | null
  screenedAt: number
}

export interface Profile {
  nickname: string
  age: number
  sex: Sex
  heightCm: number | null
  weightKg: number | null
  experience: Experience
  goal: Goal
  daysPerWeek: number
  sessionMinutes: SessionMinutes
  equipment: EquipmentBase
  /** Extra kit for home / bodyweight users (bench or sturdy chair, pull-up bar, bands, kettlebell). */
  extras: EquipmentId[]
  injuries: JointId[]
  health: HealthFlags
  createdAt: number
  /** When the current experience level began (level-up progress counts from here). */
  levelSince?: number
}

// ---------- Plan ----------
export type SplitId = 'full_body' | 'upper_lower' | 'ul_ppl' | 'ppl' | 'fb_ul'
export type DayKind =
  | 'full_a'
  | 'full_b'
  | 'full_c'
  | 'upper_a'
  | 'upper_b'
  | 'lower_a'
  | 'lower_b'
  | 'push'
  | 'pull'
  | 'legs'
export type SlotRole = 'main' | 'secondary' | 'accessory'

export interface Slot {
  id: string
  region: RegionId
  role: SlotRole
  sets: number
  exerciseId: string
  /** The user chose this exercise ("hamesha" swap or a ladder graduation): keep it on rebuilds. */
  swapped?: boolean
  /** The engine promoted this slot up a bodyweight ladder after the user earned it. */
  graduated?: boolean
  /** Superset label ('A', 'B', …): the two slots of a day sharing it are done back to back. */
  pair?: string
}

export interface PlanDay {
  id: string
  kind: DayKind
  slots: Slot[]
}

export type ReasonId =
  | 'split'
  | 'frequency'
  | 'volume'
  | 'reps_effort'
  | 'progression'
  | 'deload'
  | 'session_fit'
  | 'equipment'
  | 'injuries'
  | 'youth'
  | 'older'
  | 'conservative'
  | 'pregnancy'
  | 'beginner_days_cap'
  | 'age_days_cap'
  | 'supersets'
  | 'not_used'

export type WarningId =
  'no_option_equipment' | 'no_option_injury' | 'time_tight' | 'band_unlocks' | 'pullup_bar_unlocks'

export interface Note<Id extends string> {
  id: Id
  params: Record<string, string | number>
}

export interface PlanModes {
  youth: boolean
  older: boolean
  senior: boolean
  conservative: boolean
  pregnancy: boolean
}

export interface Plan {
  id: string
  engineVersion: number
  createdAt: number
  split: SplitId
  goal: Goal
  experience: Experience
  days: PlanDay[]
  daysPerWeek: number
  sessionMinutes: SessionMinutes
  loadingWeeks: number
  /** Weekly fractional-set target per region (drives coverage and the muscle-map heat). */
  targets: Partial<Record<RegionId, number>>
  modes: PlanModes
  reasons: Note<ReasonId>[]
  warnings: Note<WarningId>[]
  /** Completed-session count at which the user started an early deload week, if they did. */
  manualDeloadAt?: number
  /** The block that early deload ended (blocks after a deload no longer start on multiples). */
  manualDeloadBlock?: number
  /** Sessions completed on the plan this one replaced (same split): the block continues. */
  carriedSessions?: number
  /** One-set volume steps earned by recovering well from past blocks (ADR-026). */
  volumeStep?: number
  /** Set by the block change that raised volume, so that session's summary can say so. */
  volumeRaised?: { by: string; sets: number }
}

// ---------- Logging ----------
export type ExerciseType = 'heavy' | 'compound' | 'isolation' | 'bodyweight' | 'timed'

export interface Prescription {
  type: ExerciseType
  sets: number
  /** Rep range, or seconds range for timed exercises. */
  range: [number, number]
  rir: number
  restSec: number
}

/** Plain-word effort after an exercise, mapped to reps in reserve. */
export type Effort = 'easy' | 'right' | 'hard' | 'fail'
export const EFFORT_RIR: Record<Effort, number> = { easy: 4, right: 2, hard: 1, fail: 0 }

export interface SetLog {
  id: string
  sessionId: string
  exerciseId: string
  slotId: string
  order: number
  kind: 'warmup' | 'work'
  kg: number | null
  reps: number | null
  sec: number | null
  rir: number | null
  doneAt: number
}

export type ProgressionRule =
  | 'calibrate'
  | 'add_load'
  | 'add_rep'
  | 'rep_ceiling'
  | 'hold'
  | 'reduce_load'
  | 'harder_variation'
  | 'add_time'
  | 'deload'

export interface Target {
  kg: number | null
  /** Reps, or seconds for timed exercises. */
  value: number
  rule: ProgressionRule
  /** Set when the rule suggests switching to a harder variation. */
  switchTo?: string
  params: Record<string, string | number>
}
