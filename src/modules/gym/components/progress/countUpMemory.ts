/**
 * What each lifetime counter last showed in this app launch. The first view counts up from zero;
 * coming back counts only what changed (after a workout the kg total climbs from the old
 * number), and an unchanged total just sits there.
 */
export const shown = new Map<string, number>()

/** Forget what was shown, as a fresh app launch would (tests). */
export function resetCountUps() {
  shown.clear()
}
