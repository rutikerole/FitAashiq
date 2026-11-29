import { createContext, useContext } from 'react'
import type { Plan, Profile } from '../core/types.ts'
import { DEFAULT_SETTINGS, type SessionRow, type SettingsRow } from '../db/db.ts'
import { wasDiscarded } from '../db/repo.ts'

export interface AppData {
  loaded: boolean
  profile: Profile | undefined
  settings: SettingsRow
  plan: Plan | undefined
  active: SessionRow | undefined
}

export const AppContext = createContext<AppData>({
  loaded: false,
  profile: undefined,
  settings: DEFAULT_SETTINGS,
  plan: undefined,
  active: undefined,
})

export function useApp(): AppData {
  const data = useContext(AppContext)
  // A workout discarded here is over, even while the live query still holds it: otherwise Home,
  // reached straight after the discard, painted "Workout chal raha hai / Resume karo" (pass 70).
  return data.active && wasDiscarded(data.active.id) ? { ...data, active: undefined } : data
}
