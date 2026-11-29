import type { Profile } from '../types.ts'

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    nickname: 'Test',
    age: 28,
    sex: 'unspecified',
    heightCm: 175,
    weightKg: 75,
    experience: 'beginner',
    goal: 'muscle',
    daysPerWeek: 3,
    sessionMinutes: 60,
    equipment: 'gym',
    extras: [],
    injuries: [],
    health: {
      clearanceAdvised: false,
      locked: false,
      pregnant: false,
      unwell: false,
      clearedAt: null,
      screenedAt: 0,
    },
    createdAt: 0,
    ...overrides,
  }
}

/** Plan facts for tests about reasons that don't depend on them. */
export const SOME_FACTS = {
  groupDays: { chest: 2, back: 2, legs: 2, shoulders: 2 },
  bigMinDays: 2,
  mainReps: [6, 10],
  otherReps: [8, 15],
  weightedMinReps: 6,
  rir: [1, 3],
  loads: { weight: 8, reps: 1, time: 1 },
} as const
