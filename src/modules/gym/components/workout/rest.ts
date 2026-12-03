// The rest's words and its last stretch (ADR-028), shared by the Saans ring and the logger.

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
