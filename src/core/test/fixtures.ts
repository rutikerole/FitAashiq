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
export const SOME_FACTS = { bigMinDays: 2, mainReps: [6, 10], rir: [1, 3] } as const
