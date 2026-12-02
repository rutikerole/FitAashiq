// Tiny per-device UI state (V2 brief: localStorage under `fa:` keys, documented in ADR-027).
// Not user data: losing it only means a ceremony or a letter may show once more.
import type { KeptLetter } from '../../../../core/engine/letters.ts'

/** Highest Rishta level already celebrated on this device, for the history that started at `since`. */
export const SEEN_KEY = 'fa:rishta-seen'
/** A letter dismissed for the week starting on that Monday ('YYYY-MM-DD'). */
export const LETTER_PREFIX = 'fa:letter-'
/** After LETTER_PREFIX + week: the letter shown that week (KeptLetter JSON), so it stays the same. */
export const SHOWN_SUFFIX = ':shown'

interface Seen {
  level: number
  since: number | null
}

// Where storage can't be written (blocked in some private modes, or full: QuotaExceededError
// while reads still work), the value is remembered for this page's life instead, and that
// memory wins over whatever storage still holds, so a ceremony or a letter put away never comes
// back on the next visit to Home. A write that works clears it: working storage is the truth.
const memory = new Map<string, string>()

function read(key: string): string | null {
  const kept = memory.get(key)
  if (kept !== undefined) return kept
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    memory.delete(key)
  } catch {
    memory.set(key, value)
  }
}

/**
 * The level celebrated for this history. A different first workout means a different history
 * (everything deleted, another backup imported): that journey starts again.
 */
export function seenLevel(since: number | null): number {
  const raw = read(SEEN_KEY)
  if (!raw) return 1
  try {
    const v = JSON.parse(raw) as Partial<Seen>
    if (typeof v.level !== 'number' || v.since !== since) return 1
    return v.level
  } catch {
    return 1
  }
}

export function markSeen(level: number, since: number | null) {
  write(SEEN_KEY, JSON.stringify({ level, since } satisfies Seen))
}

export function letterDismissed(weekKey: string): boolean {
  return read(LETTER_PREFIX + weekKey) !== null
}

/** Forgets every letter key but this week's, so they never pile up. */
function tidyLetters(weekKey: string) {
  const mine = (k: string) =>
    k === LETTER_PREFIX + weekKey || k === LETTER_PREFIX + weekKey + SHOWN_SUFFIX
  for (const k of [...memory.keys()]) if (k.startsWith(LETTER_PREFIX) && !mine(k)) memory.delete(k)
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(LETTER_PREFIX) && !mine(k)) localStorage.removeItem(k)
    }
  } catch {
    // blocked: only memory to tidy
  }
}

/** Dismisses this week's letter and forgets older weeks' keys. */
export function dismissLetter(weekKey: string) {
  tidyLetters(weekKey)
  write(LETTER_PREFIX + weekKey, '1')
}

/** The letter shown this week, if one was (null if none, or the value is damaged). */
export function shownLetter(weekKey: string): KeptLetter | null {
  const raw = read(LETTER_PREFIX + weekKey + SHOWN_SUFFIX)
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<KeptLetter> | null
    return v && typeof v.id === 'string' && typeof v.from === 'string' ? (v as KeptLetter) : null
  } catch {
    return null
  }
}

/** Remembers the letter shown this week, so it reads the same all week; forgets older weeks. */
export function keepLetter(weekKey: string, letter: KeptLetter) {
  tidyLetters(weekKey)
  write(LETTER_PREFIX + weekKey + SHOWN_SUFFIX, JSON.stringify(letter))
}
