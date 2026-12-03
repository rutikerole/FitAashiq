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

/**
 * A chunk failed to load. Returns whether a workout is in progress: then nothing reloads now, and
 * the reload is requested for after it (when a reload can work at all). Otherwise the page
 * reloads now, once. "During a workout" is asked of the database at that moment, not of a flag
 * an effect may not have set yet (pass 52).
 *
 * `isWorkout`: the failed code is the workout screen's own. Nothing of the workout lives in this
 * tab before it loads (every set is in the database), so a reload loses nothing, and it is the
 * only way on: a waiting screen there would leave the person stuck (pass 52).
 */
export async function chunkFailed(isWorkout = false): Promise<boolean> {
  const reloadable = canReloadNow()
  if (!isWorkout && (await getActiveSession().catch(() => undefined)) !== undefined) {
    // Reload once the workout is over, wherever the person is then (pass 51: after a discard
    // they land on Home, which never noticed).
    if (reloadable) requestReload()
    return true
  }
  if (reloadable && !sessionStorage.getItem(RELOADED)) {
    sessionStorage.setItem(RELOADED, '1')
    reloadPage()
  }
  return false
}

/**
 * Whether a failed dynamic import is a chunk that could not be fetched (this tab runs an old
 * version whose files are gone after an update, or there is no network), in each browser's words
 * (and Vite's, for a chunk's stylesheet). Anything else is a genuine error in code that did load:
 * reloading would not fix it, so it gets a friendly toast and no reload (review pass 86).
 */
export function isChunkGone(err: unknown): boolean {
  // An error that wraps another (its `cause`) is a chunk gone when what it wraps is.
  for (let e = err, depth = 0; e !== undefined && depth < 5; depth++) {
    const message = e instanceof Error ? e.message : typeof e === 'string' ? e : ''
    if (CHUNK_GONE.test(message)) return true
    e = e instanceof Error ? e.cause : undefined
  }
  return false
}
const CHUNK_GONE =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i

/**
 * A card loaded on tap (the story card, the Rishta or shaadi card) could not load: its code is
 * gone (this tab runs an old version after an update) or unreachable (offline before install).
 * The same rules as a lazy screen: mid-workout the reload waits for the workout; otherwise it
 * reloads now, once. "Try again" would never work. Returns the toast's words; `card` names the
 * card as a sentence would start ("Shaadi card").
 */
export async function cardGone(card: string): Promise<string> {
  const reloadable = canReloadNow()
  const reloadsNow = reloadable && !sessionStorage.getItem(RELOADED) // read before it is set
  if (await chunkFailed())
    return reloadable
      ? `Naya version aa gaya hai. ${card} workout ke baad khulega, naye version pe. Workout safe hai.`
      : `${card} abhi load nahi hua (offline ho?). Workout safe hai; online hoke app reload karna.`
  return reloadsNow
    ? `Naya version aa gaya hai. App reload ho raha hai; phir ${card.toLowerCase()} khol lena.`
    : `${card} abhi load nahi hua. Online hoke app reload karo, phir dobara try karna.`
}
