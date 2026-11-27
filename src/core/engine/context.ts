import type {
  EquipmentBase,
  EquipmentId,
  Experience,
  Goal,
  JointId,
  PlanModes,
  Profile,
  SessionMinutes,
} from '../types.ts'

/** Everything the engine needs, resolved once from the profile. Pure data. */
export interface EngineContext {
  experience: Experience
  goal: Goal
  age: number
  days: number
  minutes: SessionMinutes
  equipment: ReadonlySet<EquipmentId>
  base: EquipmentBase
  injuries: ReadonlySet<JointId>
  maxLevel: 1 | 2 | 3
  modes: PlanModes
}

export const MIN_AGE = 13
export const MAX_AGE = 100

const ALL_EQUIPMENT: readonly EquipmentId[] = [
  'barbell',
  'rack',
  'bench',
  'dumbbell',
  'kettlebell',
  'cable',
  'machine',
  'pullup_bar',
  'dip_bars',
  'band',
]

/** Extras a home / bodyweight user may tick in onboarding. */
export const HOME_EXTRAS: readonly EquipmentId[] = [
  'bench',
  'pullup_bar',
  'band',
  'kettlebell',
  'dip_bars',
]

export function equipmentFor(
  base: EquipmentBase,
  extras: readonly EquipmentId[],
): Set<EquipmentId> {
  if (base === 'gym') return new Set(ALL_EQUIPMENT)
  const allowed = new Set(extras.filter((e) => HOME_EXTRAS.includes(e)))
  if (base === 'home') allowed.add('dumbbell')
  return allowed
}

/** Hard caps on training days by age (RESEARCH §A.13.3). */
export function maxDaysFor(age: number, experience: Experience): number {
  if (age < 18) return experience === 'advanced' ? 4 : 3
  if (age >= 65) return 4
  return 6
}

export function contextFrom(profile: Profile): EngineContext {
  const { age, experience, health } = profile
  const youth = age < 18
  const senior = age >= 65
  const older = age >= 50
  const cleared = health.clearedAt !== null
  const pregnancy = health.pregnant
  // A "yes" on the screen keeps the plan conservative until clearance is attested; pregnancy
  // stays conservative even after clearance (RESEARCH §A.10).
  const conservative = (health.clearanceAdvised && !cleared) || pregnancy

  let maxLevel: 1 | 2 | 3 = experience === 'beginner' ? 2 : 3
  if ((youth && experience !== 'advanced') || senior || pregnancy) maxLevel = 2

  return {
    experience,
    goal: profile.goal,
    age,
    days: Math.max(1, Math.min(profile.daysPerWeek, maxDaysFor(age, experience))),
    minutes: profile.sessionMinutes,
    equipment: equipmentFor(profile.equipment, profile.extras),
    base: profile.equipment,
    injuries: new Set(profile.injuries),
    maxLevel,
    modes: { youth, older, senior, conservative, pregnancy },
  }
}

/** Whether the profile may get a plan at all right now (ADR-010). */
export type Blocker = 'too_young' | 'locked' | 'pregnancy_clearance' | 'unwell'

export function planBlocker(profile: Profile): Blocker | null {
  if (profile.age < MIN_AGE) return 'too_young'
  const cleared = profile.health.clearedAt !== null
  if (profile.health.locked && !cleared) return 'locked'
  if (profile.health.pregnant && !cleared) return 'pregnancy_clearance'
  // Acute illness or recent surgery: no training plan until the user says they are better.
  if (profile.health.unwell) return 'unwell'
  return null
}
