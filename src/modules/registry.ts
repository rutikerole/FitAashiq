// The app is a set of modules (ADR-019). v1 ships Gym; the rest are locked tiles. Adding one
// later = a folder under modules/, a new Dexie version for its tables, and flipping `status`.
import type { Moment } from '../core/copy/types.ts'
import type { IconName } from '../ui/components/Icon.tsx'

export interface ModuleDef {
  id: 'gym' | 'diet' | 'focus' | 'tasks' | 'goals'
  title: string
  tagline: string
  icon: IconName
  status: 'active' | 'locked'
  lockedMoment?: Moment
}

export const MODULES: readonly ModuleDef[] = [
  {
    id: 'gym',
    title: 'FitAashiq Gym',
    tagline: 'Lifting, plans, progress',
    icon: 'dumbbell',
    status: 'active',
  },
  {
    id: 'diet',
    title: 'Diet',
    tagline: 'Khana bhi pyaar hai',
    icon: 'flame',
    status: 'locked',
    lockedMoment: 'coming_soon_diet',
  },
  {
    id: 'focus',
    title: 'Focus',
    tagline: 'Dhyaan ek jagah',
    icon: 'timer',
    status: 'locked',
    lockedMoment: 'coming_soon_focus',
  },
  {
    id: 'tasks',
    title: 'Tasks',
    tagline: 'Kaam bhi, ishq bhi',
    icon: 'check',
    status: 'locked',
    lockedMoment: 'coming_soon_tasks',
  },
  {
    id: 'goals',
    title: 'Goals',
    tagline: 'Sapne with deadlines',
    icon: 'bolt',
    status: 'locked',
    lockedMoment: 'coming_soon_goals',
  },
]
