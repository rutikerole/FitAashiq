import { createContext, useContext } from 'react'
import type { Plan, Profile } from '../core/types.ts'
import { DEFAULT_SETTINGS, type SessionRow, type SettingsRow } from '../db/db.ts'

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
  return useContext(AppContext)
}
