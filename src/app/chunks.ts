// What to do when a piece of this build's code cannot be loaded (ADR-016). After an app update a
// tab still running the old code finds its chunks gone. It reloads once onto the new version, but
// never during a workout: then the reload waits (requestReload) until the workout is over. Shared
// by the lazy screens (App.tsx) and the parts loaded on tap, such as the story card.
import { getActiveSession } from '../db/repo.ts'
import { reloadPage, requestReload } from '../platform/pwaStore.ts'

/** Set while the reload onto the new version is under way, so a failed chunk reloads only once. */
export const RELOADED = 'fa-reloaded'

/**
 * Offline before the app was ever installed (no service worker yet), a reload only shows the
 * browser's offline page. Asked when a reload is decided and again when it would run (pass 58:
 * signal lost in between, a gym basement).
 */
export function canReloadNow(): boolean {
  const installed =
    typeof navigator.serviceWorker === 'object' && navigator.serviceWorker.controller !== null
  return navigator.onLine || installed
}

/** A chunk loaded: the next failure may reload again. */
export function chunkLoaded() {
  sessionStorage.removeItem(RELOADED)
}

export interface ChunkFailure {
  /** A workout is in progress, so nothing reloads now. */
  duringWorkout: boolean
  /** A reload onto the new version is on its way: now, or once the workout is over. */
  reloading: boolean
}

/**
 * A chunk failed to load. During a workout, the reload is requested for after it (when a reload
 * can work at all). Otherwise the page reloads now, once. "During a workout" is asked of the
 * database at that moment, not of a flag an effect may not have set yet (pass 52).
 *
 * `isWorkout`: the failed code is the workout screen's own. Nothing of the workout lives in this
 * tab before it loads (every set is in the database), so a reload loses nothing, and it is the
 * only way on: a waiting screen there would leave the person stuck (pass 52).
 */
export async function chunkFailed({ isWorkout = false } = {}): Promise<ChunkFailure> {
  const reloadable = canReloadNow()
  const running = isWorkout
    ? false
    : (await getActiveSession().catch(() => undefined)) !== undefined
  if (running) {
    // Reload once the workout is over, wherever the person is then (pass 51: after a discard
    // they land on Home, which never noticed).
    if (reloadable) requestReload()
    return { duringWorkout: true, reloading: reloadable }
  }
  if (!reloadable || sessionStorage.getItem(RELOADED))
    return { duringWorkout: false, reloading: false }
  sessionStorage.setItem(RELOADED, '1')
  reloadPage()
  return { duringWorkout: false, reloading: true }
}
