// "Saans", the rest ring (ADR-028): it breathes in for 4 s and out for 6 s (a slow out-breath
// calms the heart rate between sets), then beats like a heart through the last 3 seconds.
// The ring's CSS animation and its "saans lo / chhodo" label both come from these numbers.

export const INHALE_MS = 4000
export const EXHALE_MS = 6000
export const BREATH_MS = INHALE_MS + EXHALE_MS
/** The heartbeat countdown before the end of rest. */
export const BEAT_MS = 3000

export type Breath = 'inhale' | 'exhale' | 'beat' | 'over'

/** Where in the 10 s breath `sinceStart` ms falls (0 ≤ offset < BREATH_MS). */
export function cycleOffset(sinceStart: number): number {
  return ((sinceStart % BREATH_MS) + BREATH_MS) % BREATH_MS
}

/**
 * The ring's phase: breathing from the start of rest, a heartbeat in the last BEAT_MS, overtime
 * after zero. `sinceStart` anchors the breath to when the rest began, so a reload or a ±15 s
 * change keeps the rhythm instead of restarting it.
 */
export function breathPhase(sinceStart: number, remaining: number): Breath {
  if (remaining <= 0) return 'over'
  if (remaining <= BEAT_MS) return 'beat'
  return cycleOffset(sinceStart) < INHALE_MS ? 'inhale' : 'exhale'
}

/** 3, 2, 1 through the last three seconds (one heartbeat and one buzz each); otherwise null. */
export function beatSecond(remaining: number): number | null {
  if (remaining <= 0 || remaining > BEAT_MS) return null
  return Math.ceil(remaining / 1000)
}
