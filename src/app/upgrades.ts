import type { AppDB } from '../db/db.ts'
import { requestReload } from '../platform/pwaStore.ts'

/**
 * A newer version upgraded the database from another tab: Dexie closes this tab's connection,
 * and this tab's old code must not keep writing old-shaped rows for long. It reloads onto the new
 * version as soon as no workout or onboarding is in progress (pass 54, ADR-003).
 */
export function reloadOnUpgrade(d: AppDB) {
  d.on('versionchange', () => {
    requestReload()
  })
}
