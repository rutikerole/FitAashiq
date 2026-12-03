// "Saal bhar ka ishq" seen once (ADR-034): which edition of the year was last opened on this
// device, so Progress can say "Naya" until it is. Per-device UI state under an `fa:` key
// (ADR-027): forgotten with the history on "Delete all data" and on a backup import.
import type { WrappedWindow } from '../../../core/stats/wrapped.ts'
import { readLocal, writeLocal } from '../../../platform/localState.ts'

export const SAAL_SEEN_KEY = 'fa:saal-seen'

/**
 * What a new edition is: a calendar year once it is offered ("2025"), else the rolling year
 * ("rolling"), which changes every day and so is new only until first opened.
 */
export function saalEdition(windows: readonly WrappedWindow[]): string {
  return windows.find((w) => w.kind === 'year')?.key ?? 'rolling'
}

export function saalSeen(edition: string): boolean {
  return readLocal(SAAL_SEEN_KEY) === edition
}

export function markSaalSeen(edition: string) {
  writeLocal(SAAL_SEEN_KEY, edition)
}
