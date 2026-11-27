import type { DayKind, Experience, RegionId, SlotRole, SplitId } from '../types.ts'

/** Split matrix (RESEARCH §A.13.3). Every muscle is trained ≥ 2×/week whenever days ≥ 2. */
export function chooseSplit(
  days: number,
  experience: Experience,
): { split: SplitId; kinds: DayKind[] } {
  switch (days) {
    case 1:
      return { split: 'full_body', kinds: ['full_a'] }
    case 2:
      return experience === 'advanced'
        ? { split: 'upper_lower', kinds: ['upper_a', 'lower_a'] }
        : { split: 'full_body', kinds: ['full_a', 'full_b'] }
    case 3:
      return { split: 'full_body', kinds: ['full_a', 'full_b', 'full_c'] }
    case 4:
      return { split: 'upper_lower', kinds: ['upper_a', 'lower_a', 'upper_b', 'lower_b'] }
    case 5:
      // Beginners: more, shorter full-body-ish days at beginner volume; others: U/L + PPL.
      return experience === 'beginner'
        ? { split: 'fb_ul', kinds: ['full_a', 'upper_a', 'lower_a', 'full_b', 'full_c'] }
        : { split: 'ul_ppl', kinds: ['upper_a', 'lower_a', 'push', 'pull', 'legs'] }
    default:
      return experience === 'beginner'
        ? {
            split: 'fb_ul',
            kinds: ['full_a', 'upper_a', 'lower_a', 'full_b', 'upper_b', 'lower_b'],
          }
        : { split: 'ppl', kinds: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] }
  }
}

export interface MenuItem {
  region: RegionId
  /** Role of the first slot this region gets on this day. Main slots require compound lifts. */
  role: SlotRole
}

const m = (region: RegionId, role: SlotRole = 'accessory'): MenuItem => ({ region, role })

/**
 * Which regions each day may train, in priority order. Main lifts open the session; the
 * allocator adds the rest by need. A region missing from a day's menu is never placed there.
 */
export const DAY_MENUS: Record<DayKind, readonly MenuItem[]> = {
  full_a: [
    m('quads', 'main'),
    m('chest_mid', 'main'),
    m('upper_back', 'main'),
    m('hamstrings_hip', 'secondary'),
    m('delt_side'),
    m('lats', 'secondary'),
    m('biceps'),
    m('triceps_long'),
    m('calves'),
    m('abs'),
    m('delt_rear'),
    m('glute_max', 'secondary'),
    m('hamstrings_knee'),
    m('chest_upper', 'secondary'),
    m('triceps_short'),
    m('obliques'),
    m('glute_med'),
  ],
  full_b: [
    m('hamstrings_hip', 'main'),
    m('chest_upper', 'main'),
    m('lats', 'main'),
    m('quads', 'secondary'),
    m('delt_rear'),
    m('delt_side'),
    m('triceps_short'),
    m('biceps'),
    m('glute_max', 'secondary'),
    m('obliques'),
    m('upper_back', 'secondary'),
    m('hamstrings_knee'),
    m('chest_mid', 'secondary'),
    m('triceps_long'),
    m('abs'),
    m('calves'),
    m('glute_med'),
  ],
  full_c: [
    m('quads', 'main'),
    m('delt_front', 'main'),
    m('upper_back', 'main'),
    m('glute_max', 'secondary'),
    m('hamstrings_knee'),
    m('chest_mid', 'secondary'),
    m('lats', 'secondary'),
    m('delt_side'),
    m('triceps_long'),
    m('biceps'),
    m('abs'),
    m('calves'),
    m('delt_rear'),
    m('hamstrings_hip', 'secondary'),
    m('glute_med'),
  ],
  upper_a: [
    m('chest_mid', 'main'),
    m('upper_back', 'main'),
    m('delt_front', 'secondary'),
    m('lats', 'secondary'),
    m('delt_side'),
    m('triceps_short'),
    m('biceps'),
    m('delt_rear'),
    m('chest_upper', 'secondary'),
    m('triceps_long'),
    m('traps'),
  ],
  upper_b: [
    m('chest_upper', 'main'),
    m('lats', 'main'),
    m('upper_back', 'secondary'),
    m('delt_side'),
    m('chest_mid', 'secondary'),
    m('triceps_long'),
    m('biceps'),
    m('delt_rear'),
    m('triceps_short'),
    m('brachialis'),
    m('forearms'),
  ],
  lower_a: [
    m('quads', 'main'),
    m('hamstrings_hip', 'main'),
    m('glute_max', 'secondary'),
    m('hamstrings_knee'),
    m('calves'),
    m('abs'),
    m('glute_med'),
    m('adductors'),
    m('obliques'),
  ],
  lower_b: [
    m('hamstrings_hip', 'main'),
    m('quads', 'main'),
    m('glute_max', 'secondary'),
    m('hamstrings_knee'),
    m('calves'),
    m('obliques'),
    m('glute_med'),
    m('abs'),
    m('lower_back'),
  ],
  push: [
    m('chest_mid', 'main'),
    m('delt_front', 'main'),
    m('chest_upper', 'secondary'),
    m('delt_side'),
    m('triceps_long'),
    m('triceps_short'),
  ],
  pull: [
    m('lats', 'main'),
    m('upper_back', 'main'),
    m('delt_rear'),
    m('biceps'),
    m('traps'),
    m('brachialis'),
    m('forearms'),
  ],
  legs: [
    m('quads', 'main'),
    m('hamstrings_hip', 'main'),
    m('hamstrings_knee'),
    m('glute_max', 'secondary'),
    m('calves'),
    m('abs'),
    m('glute_med'),
    m('adductors'),
    m('obliques'),
  ],
}

export const DAY_NAMES: Record<DayKind, string> = {
  full_a: 'Full body A',
  full_b: 'Full body B',
  full_c: 'Full body C',
  upper_a: 'Upper A',
  upper_b: 'Upper B',
  lower_a: 'Lower A',
  lower_b: 'Lower B',
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
}
