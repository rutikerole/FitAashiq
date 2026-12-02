// Tiny per-device UI state under `fa:` keys in localStorage (V2 brief, ADR-027). Not user data:
// losing it only means a ceremony or a letter shows once more. But it describes the history it
// was written for (a letter names an exercise, a ceremony remembers the first workout), so it is
// forgotten with that history: on "Delete all data" and on a backup import (pass 77).

export const LOCAL_PREFIX = 'fa:'

// Where storage can't be written (blocked in some private modes, or full: QuotaExceededError
// while reads still work), the value is remembered for this page's life instead, and that
// memory wins over whatever storage still holds, so a ceremony or a letter put away never comes
// back on the next visit to Home. A write that works clears it: working storage is the truth.
const memory = new Map<string, string>()

export function readLocal(key: string): string | null {
  const kept = memory.get(key)
  if (kept !== undefined) return kept
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    memory.delete(key)
  } catch {
    memory.set(key, value)
  }
}

/** Forgets every `fa:` key the test picks, in storage and in memory alike. */
export function forgetLocalWhere(pick: (key: string) => boolean) {
  const ours = (k: string | null): k is string => k?.startsWith(LOCAL_PREFIX) === true && pick(k)
  for (const k of [...memory.keys()]) if (ours(k)) memory.delete(k)
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (ours(k)) localStorage.removeItem(k)
    }
  } catch {
    // Storage that can't be read holds nothing of ours to forget.
  }
}

/** Every `fa:` key (and its in-memory stand-in) is gone: the history it described is gone. */
export function forgetLocalState() {
  forgetLocalWhere(() => true)
}
