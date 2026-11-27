// Haptics are a progressive enhancement: Android Chrome vibrates; iOS Safari has no Vibration API.
export type HapticKind = 'tap' | 'success' | 'pr' | 'timer' | 'warn'

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  success: 18,
  pr: [24, 90, 40],
  timer: [180, 90, 180],
  warn: [40, 60, 40],
}

let enabled = true

export function setHapticsEnabled(on: boolean) {
  enabled = on
}

export function haptic(kind: HapticKind) {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) return
  try {
    navigator.vibrate(PATTERNS[kind])
  } catch {
    // Some browsers throw before the first user gesture; vibration is optional.
  }
}
