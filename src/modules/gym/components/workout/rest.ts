// The rest's words and its last stretch (ADR-028), shared by the Saans ring and the logger.

import { forgetLocalWhere } from '../../../../platform/localState.ts'

/**
 * Which rest the workout logger was opened for (ADR-028 §7): a per-device UI key, not user data,
 * holding "<session id>:<rest start>".
 */
export const REST_OPEN_KEY = 'fa:rest-open'

/** A workout that has ended (finished or discarded, from any screen) takes its rest with it. */
export function forgetRestOpen() {
  forgetLocalWhere((k) => k === REST_OPEN_KEY)
}

/** The last stretch of a rest: the ring asks "Taiyaar?" and the logger opens by itself. */
export const READY_MS = 10_000

/**
 * The ring's word: "Saans lo" through the rest (one calm instruction, never "chhodo", which reads
 * as "quit"), "Taiyaar?" for the last 10 seconds, "Chalo!" in gold once it is over.
 */
export function saansLabel(remaining: number): string {
  if (remaining <= 0) return 'Chalo!'
  if (remaining <= READY_MS) return 'Taiyaar?'
  return 'Saans lo'
}
