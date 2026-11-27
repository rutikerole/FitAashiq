import type { EquipmentId, ExerciseDef, JointId, Prescription } from '../../core/types.ts'

const GYM_ONLY: readonly EquipmentId[] = ['barbell', 'rack', 'cable', 'machine', 'dip_bars']

/** Where an exercise can be done: the badge shown next to every alternative. */
export function placeOf(e: ExerciseDef): 'Gym' | 'Home' | 'Bodyweight' {
  if (e.equipment.some((k) => GYM_ONLY.includes(k))) return 'Gym'
  if (e.equipment.includes('dumbbell') || e.equipment.includes('kettlebell')) return 'Home'
  return 'Bodyweight'
}

export const JOINT_LABEL: Record<JointId, string> = {
  shoulder: 'shoulder',
  elbow: 'elbow',
  wrist: 'wrist',
  lower_back: 'lower back',
  hip: 'hip',
  knee: 'knee',
  ankle: 'ankle',
  neck: 'neck',
}

export const EQUIPMENT_LABEL: Record<EquipmentId, string> = {
  barbell: 'Barbell',
  rack: 'Rack',
  bench: 'Bench',
  dumbbell: 'Dumbbells',
  kettlebell: 'Kettlebell',
  cable: 'Cable',
  machine: 'Machine',
  pullup_bar: 'Pull-up bar',
  dip_bars: 'Dip bars',
  band: 'Band',
}

/** "3 × 8–12 · 2 in reserve" */
export function rxLabel(p: Prescription): string {
  const [lo, hi] = p.range
  const reps =
    p.type === 'timed'
      ? `${String(lo)}–${String(hi)} s`
      : lo === hi
        ? String(lo)
        : `${String(lo)}–${String(hi)}`
  return `${String(p.sets)} × ${reps} · ${String(p.rir)} in reserve`
}
