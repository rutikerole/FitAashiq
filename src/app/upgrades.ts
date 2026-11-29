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

/**
 * Backstop for the PWA library's own signal (pass 57): a tab registered moments before an update
 * can miss workbox-window's takeover event if Update is tapped elsewhere within ~200 ms. The
 * browser's `controllerchange` fires in every tab the new version takes over, so it marks the
 * reload pending too (same rules: never during a workout or onboarding). Only a change from an
 * existing controller counts: the first install taking control is not a new version.
 */
export function reloadOnTakeover(sw: ServiceWorkerContainer | undefined = navigator.serviceWorker) {
  if (typeof sw !== 'object') return
  let hadController = sw.controller !== null
  sw.addEventListener('controllerchange', () => {
    if (hadController) requestReload()
    hadController = true
  })
}
