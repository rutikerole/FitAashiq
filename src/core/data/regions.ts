import type { MuscleGroup, RegionId } from '../types.ts'

export interface RegionInfo {
  id: RegionId
  group: MuscleGroup
  label: string
  /** Share of the group's weekly sets this region should receive (RESEARCH §A.13.2). */
  weight: number
  /**
   * Covered well enough by other lifts (presses train front delts, hinges train the lower back,
   * curls train the brachialis). The engine never opens a dedicated slot just for these.
   */
  indirectOk: boolean
  /** Used to break ties when time is short: big, goal-relevant regions win. */
  priority: number
  /** Shown in the alternatives sheet so the user understands the region. */
  hint: string
}

export const REGIONS: readonly RegionInfo[] = [
  {
    id: 'chest_upper',
    group: 'chest',
    label: 'Upper chest',
    weight: 0.4,
    indirectOk: false,
    priority: 0.8,
    hint: 'Incline presses and low-to-high flys.',
  },
  {
    id: 'chest_mid',
    group: 'chest',
    label: 'Chest',
    weight: 0.6,
    indirectOk: false,
    priority: 1,
    hint: 'Flat presses, push-ups, flys.',
  },
  {
    id: 'chest_lower',
    group: 'chest',
    label: 'Lower chest',
    weight: 0,
    indirectOk: true,
    priority: 0.2,
    hint: 'Flat presses and dips already train it. Extra work is optional.',
  },
  {
    id: 'delt_front',
    group: 'shoulders',
    label: 'Front shoulder',
    weight: 0.4,
    indirectOk: true,
    priority: 0.5,
    hint: 'Overhead presses. Chest pressing trains it a lot too.',
  },
  {
    id: 'delt_side',
    group: 'shoulders',
    label: 'Side shoulder',
    weight: 0.8,
    indirectOk: false,
    priority: 0.8,
    hint: 'Lateral raises: the width of your shoulders.',
  },
  {
    id: 'delt_rear',
    group: 'shoulders',
    label: 'Rear shoulder',
    weight: 0.6,
    indirectOk: false,
    priority: 0.6,
    hint: 'Rear flys and face pulls: posture and shoulder health.',
  },
  {
    id: 'lats',
    group: 'back',
    label: 'Lats',
    weight: 1,
    indirectOk: false,
    priority: 1,
    hint: 'Pull-ups, pulldowns, one-arm rows: back width.',
  },
  {
    id: 'upper_back',
    group: 'back',
    label: 'Upper back',
    weight: 0.8,
    indirectOk: false,
    priority: 1,
    hint: 'Rows: back thickness and posture.',
  },
  {
    id: 'traps',
    group: 'back',
    label: 'Traps',
    weight: 0.4,
    indirectOk: true,
    priority: 0.3,
    hint: 'Shrugs and Y-raises. Rows and carries help too.',
  },
  {
    id: 'lower_back',
    group: 'back',
    label: 'Lower back',
    weight: 0.4,
    indirectOk: true,
    priority: 0.3,
    hint: 'Back extensions. Hinges already load it.',
  },
  {
    id: 'biceps',
    group: 'biceps',
    label: 'Biceps',
    weight: 0.8,
    indirectOk: false,
    priority: 0.7,
    hint: 'Curls of all kinds. Rows and pull-ups help.',
  },
  {
    id: 'brachialis',
    group: 'biceps',
    label: 'Arm thickness',
    weight: 0.3,
    indirectOk: true,
    priority: 0.2,
    hint: 'Hammer curls. Every curl trains it a bit.',
  },
  {
    id: 'forearms',
    group: 'biceps',
    label: 'Forearms & grip',
    weight: 0.3,
    indirectOk: true,
    priority: 0.2,
    hint: 'Carries, hangs, wrist curls. Heavy pulling helps.',
  },
  {
    id: 'triceps_long',
    group: 'triceps',
    label: 'Triceps (overhead)',
    weight: 0.5,
    indirectOk: false,
    priority: 0.7,
    hint: 'Overhead extensions stretch and grow the long head.',
  },
  {
    id: 'triceps_short',
    group: 'triceps',
    label: 'Triceps (pushdown)',
    weight: 0.5,
    indirectOk: false,
    priority: 0.6,
    hint: 'Pushdowns and close-grip presses. Pressing helps too.',
  },
  {
    id: 'quads',
    group: 'quads',
    label: 'Quads',
    weight: 1,
    indirectOk: false,
    priority: 1,
    hint: 'Squats, leg press, lunges, leg extensions.',
  },
  {
    id: 'hamstrings_hip',
    group: 'hamstrings',
    label: 'Hamstrings (hinge)',
    weight: 0.5,
    indirectOk: false,
    priority: 1,
    hint: 'RDLs and hinges: hamstrings worked from the hip.',
  },
  {
    id: 'hamstrings_knee',
    group: 'hamstrings',
    label: 'Hamstrings (curl)',
    weight: 0.5,
    indirectOk: false,
    priority: 0.8,
    hint: 'Leg curls: hamstrings worked from the knee. Squats do not train them.',
  },
  {
    id: 'glute_max',
    group: 'glutes',
    label: 'Glutes',
    weight: 0.8,
    indirectOk: false,
    priority: 0.9,
    hint: 'Hip thrusts, bridges, hinges, lunges.',
  },
  {
    id: 'glute_med',
    group: 'glutes',
    label: 'Side glutes',
    weight: 0.3,
    indirectOk: false,
    priority: 0.3,
    hint: 'Abduction work: hip stability.',
  },
  {
    id: 'adductors',
    group: 'glutes',
    label: 'Inner thighs',
    weight: 0.4,
    indirectOk: true,
    priority: 0.2,
    hint: 'Deep squats train them well. Adduction work is extra.',
  },
  {
    id: 'calves',
    group: 'calves',
    label: 'Calves',
    weight: 0.6,
    indirectOk: false,
    priority: 0.5,
    hint: 'Calf raises with a pause in the stretch.',
  },
  {
    id: 'abs',
    group: 'core',
    label: 'Abs',
    weight: 0.6,
    indirectOk: false,
    priority: 0.5,
    hint: 'Crunches, leg raises, planks. Upper/lower abs is a myth.',
  },
  {
    id: 'obliques',
    group: 'core',
    label: 'Obliques',
    weight: 0.3,
    indirectOk: false,
    priority: 0.3,
    hint: 'Anti-rotation and side planks.',
  },
]

export const REGION_IDS: readonly RegionId[] = REGIONS.map((r) => r.id)

const byId = new Map(REGIONS.map((r) => [r.id, r]))
export function region(id: RegionId): RegionInfo {
  const info = byId.get(id)
  if (!info) throw new Error(`Unknown region ${id}`)
  return info
}

export const GROUP_LABEL: Record<MuscleGroup, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  back: 'Back',
  biceps: 'Biceps & forearms',
  triceps: 'Triceps',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes & hips',
  calves: 'Calves',
  core: 'Core',
}

export const LOWER_BODY_GROUPS: ReadonlySet<MuscleGroup> = new Set([
  'quads',
  'hamstrings',
  'glutes',
  'calves',
])
