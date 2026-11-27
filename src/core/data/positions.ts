// Exercises performed lying on the back or on the belly (or pressing the belly into a pad). Pregnancy-conservative mode hides
// them (RESEARCH §A.10: avoid lying flat if it causes light-headedness; no belly pressure).
export const LYING_EXERCISES: ReadonlySet<string> = new Set([
  // on the back
  'barbell-bench-press',
  'db-bench-press',
  'db-fly',
  'db-floor-press',
  'bridged-db-floor-press',
  'db-pullover',
  'decline-barbell-press',
  'decline-db-press',
  'close-grip-bench-press',
  'ez-skull-crusher',
  'db-skull-crusher',
  'barbell-hip-thrust',
  'db-hip-thrust',
  'single-leg-hip-thrust',
  'glute-bridge',
  'single-leg-glute-bridge',
  'sliding-leg-curl',
  'single-leg-sliding-leg-curl',
  'crunch',
  'reverse-crunch',
  'dead-bug',
  'bicycle-crunch',
  // on the belly
  'prone-t-raise',
  'prone-y-raise',
  'superman',
  'lying-leg-curl',
  'db-lying-leg-curl',
  'chest-supported-db-row',
  'chest-supported-rear-delt-raise',
  'incline-db-y-raise',
  'back-extension-45',
  'plank',
])

/** Head-down, inverted or fall-risk movements, also excluded in pregnancy mode (ACOG 2020). */
export const FALL_OR_INVERTED: ReadonlySet<string> = new Set([
  'pike-push-up',
  'elevated-pike-push-up',
  'wall-handstand-push-up',
  'decline-push-up',
  'nordic-curl',
  'nordic-curl-negative',
  'pistol-squat',
  'hanging-leg-raise',
  'hanging-knee-raise',
  'archer-pull-up',
])
