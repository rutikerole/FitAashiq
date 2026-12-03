// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  compareSet,
  gainText,
  ghostSet,
  hintParts,
  hintText,
  liveHint,
  NUDGE_MAX,
  WEIGHT_EPS,
  type GhostSet,
  type Hint,
} from './ghost.ts'
import { lbToKg } from '../units.ts'

const w = (kg: number | null, reps: number | null): GhostSet => ({ kg, reps, sec: null })
const t = (kg: number | null, sec: number): GhostSet => ({ kg, reps: null, sec })

describe('ghostSet', () => {
  const ghost = { at: 1, sets: [w(60, 8), w(60, 7)] }
  test('is the same set from last time', () => {
    expect(ghostSet(ghost, 0)).toEqual(w(60, 8))
    expect(ghostSet(ghost, 1)).toEqual(w(60, 7))
  })
  test('there is no ghost past last time’s sets, before the first, or with no history', () => {
    expect(ghostSet(ghost, 2)).toBeNull()
    expect(ghostSet(ghost, -1)).toBeNull()
    expect(ghostSet(null, 0)).toBeNull()
    expect(ghostSet(undefined, 0)).toBeNull()
    expect(ghostSet({ at: 1, sets: [] }, 0)).toBeNull()
  })
})

describe('compareSet: weighted', () => {
  test('more reps at the same weight beats; the same is a tie; fewer is under', () => {
    expect(compareSet(w(60, 9), w(60, 8), 'weight')).toBe('beat')
    expect(compareSet(w(60, 8), w(60, 8), 'weight')).toBe('tie')
    expect(compareSet(w(60, 7), w(60, 8), 'weight')).toBe('under')
  })
  test('more weight for the same or more reps beats', () => {
    expect(compareSet(w(62.5, 8), w(60, 8), 'weight')).toBe('beat')
    expect(compareSet(w(62.5, 9), w(60, 8), 'weight')).toBe('beat')
  })
  test('heavier for fewer reps beats only on a higher estimated 1RM', () => {
    // 62.5 × 5 ≈ 72.9 vs 60 × 6 = 72.0: ahead. 62.5 × 4 ≈ 70.8: under.
    expect(compareSet(w(62.5, 5), w(60, 6), 'weight')).toBe('beat')
    expect(compareSet(w(62.5, 4), w(60, 6), 'weight')).toBe('under')
  })
  test('lighter for more reps beats only on a higher estimated 1RM', () => {
    // 55 × 10 ≈ 73.3 vs 60 × 5 = 70: ahead. 55 × 6 = 66: under.
    expect(compareSet(w(55, 10), w(60, 5), 'weight')).toBe('beat')
    expect(compareSet(w(55, 6), w(60, 5), 'weight')).toBe('under')
    expect(compareSet(w(55, 8), w(60, 8), 'weight')).toBe('under')
  })
  test('an estimate is only trusted up to 10 reps (pr.ts): past that only reps and weight count', () => {
    expect(compareSet(w(50, 15), w(60, 4), 'weight')).toBe('under')
  })
  test('under-18s never win on an estimate (ADR-010)', () => {
    expect(compareSet(w(62.5, 5), w(60, 6), 'weight', { noEstimate: true })).toBe('under')
    expect(compareSet(w(55, 10), w(60, 5), 'weight', { noEstimate: true })).toBe('under')
    expect(compareSet(w(60, 9), w(60, 8), 'weight', { noEstimate: true })).toBe('beat')
  })
  test('a load re-typed in the other unit is the same weight, not a race won or lost', () => {
    // 60 kg shown as 132.3 lb and typed back: 60.01 kg.
    expect(compareSet(w(lbToKg(132.3), 8), w(60, 8), 'weight')).toBe('tie')
    expect(compareSet(w(60 + WEIGHT_EPS * 0.99, 8), w(60, 8), 'weight')).toBe('tie')
    expect(compareSet(w(60 - WEIGHT_EPS * 0.99, 8), w(60, 8), 'weight')).toBe('tie')
    expect(compareSet(w(60 + 2 * WEIGHT_EPS, 8), w(60, 8), 'weight')).toBe('beat')
  })
  test('missing values count as zero', () => {
    expect(compareSet(w(null, 8), w(0, 8), 'weight')).toBe('tie')
    expect(compareSet(w(60, null), w(60, 0), 'weight')).toBe('tie')
  })
})

describe('compareSet: bodyweight and timed', () => {
  test('bodyweight reps race on reps; added weight counts like a heavier load', () => {
    expect(compareSet(w(null, 13), w(null, 12), 'reps')).toBe('beat')
    expect(compareSet(w(null, 12), w(null, 12), 'reps')).toBe('tie')
    expect(compareSet(w(null, 10), w(null, 12), 'reps')).toBe('under')
    expect(compareSet(w(5, 12), w(null, 12), 'reps')).toBe('beat')
    // No estimate for bodyweight: fewer reps with a vest is a different day, not a win.
    expect(compareSet(w(10, 6), w(null, 12), 'reps')).toBe('under')
  })
  test('timed sets race on seconds', () => {
    expect(compareSet(t(null, 50), t(null, 45), 'time')).toBe('beat')
    expect(compareSet(t(null, 45), t(null, 45), 'time')).toBe('tie')
    expect(compareSet(t(null, 40), t(null, 45), 'time')).toBe('under')
    expect(compareSet(t(10, 45), t(null, 45), 'time')).toBe('beat')
    expect(compareSet(t(null, 60), t(10, 45), 'time')).toBe('under')
  })
})

describe('liveHint', () => {
  test('ahead by weight, by reps, or both', () => {
    expect(liveHint(w(62.5, 8), w(60, 8), 'weight')).toEqual({
      kind: 'ahead',
      kg: 2.5,
      value: 0,
      e1rm: null,
    })
    expect(liveHint(w(60, 9), w(60, 8), 'weight')).toEqual({
      kind: 'ahead',
      kg: 0,
      value: 1,
      e1rm: null,
    })
    expect(liveHint(w(62.5, 9), w(60, 8), 'weight')).toEqual({
      kind: 'ahead',
      kg: 2.5,
      value: 1,
      e1rm: null,
    })
  })
  test('ahead on the estimate alone says so, with the estimate’s margin', () => {
    const h = liveHint(w(62.5, 5), w(60, 6), 'weight')
    expect(h.kind).toBe('ahead')
    if (h.kind !== 'ahead') return
    expect(h.e1rm).toBeCloseTo(62.5 * (1 + 5 / 30) - 72, 6)
    const lighter = liveHint(w(55, 10), w(60, 5), 'weight')
    expect(lighter.kind === 'ahead' && lighter.e1rm !== null && lighter.e1rm > 0).toBe(true)
  })
  test('a tie is one rep (or one second) from a new record', () => {
    expect(liveHint(w(60, 8), w(60, 8), 'weight')).toEqual({ kind: 'close', more: 1 })
    expect(liveHint(t(null, 45), t(null, 45), 'time')).toEqual({ kind: 'close', more: 1 })
    // One short of last time: two more beat it.
    expect(liveHint(w(60, 7), w(60, 8), 'weight')).toEqual({ kind: 'close', more: 2 })
  })
  test('the nudge never reaches further than a little', () => {
    expect(liveHint(w(60, 5), w(60, 8), 'weight')).toEqual({ kind: 'ghost' })
    expect(liveHint(t(null, 30), t(null, 45), 'time')).toEqual({ kind: 'ghost' })
    expect(liveHint(t(null, 41), t(null, 45), 'time')).toEqual({ kind: 'close', more: 5 })
  })
  test('people whose plan says go gently are never nudged, only shown the ghost', () => {
    expect(liveHint(w(60, 8), w(60, 8), 'weight', { gentle: true })).toEqual({ kind: 'ghost' })
    // Being ahead is information, not a push: it still shows.
    expect(liveHint(w(60, 9), w(60, 8), 'weight', { gentle: true }).kind).toBe('ahead')
  })
  test('a lighter target (after missed sessions) only shows the ghost', () => {
    expect(liveHint(w(55, 8), w(60, 8), 'weight')).toEqual({ kind: 'ghost' })
  })
})

describe('hint text', () => {
  test('ahead: what grew, in the person’s units', () => {
    expect(hintText(liveHint(w(62.5, 8), w(60, 8), 'weight'), 'weight', 'metric')).toBe(
      '+2.5 kg vs last time',
    )
    expect(hintText(liveHint(w(60, 9), w(60, 8), 'weight'), 'weight', 'metric')).toBe(
      '+1 rep vs last time',
    )
    expect(hintText(liveHint(w(60, 10), w(60, 8), 'weight'), 'weight', 'metric')).toBe(
      '+2 reps vs last time',
    )
    expect(
      hintText(liveHint(w(lbToKg(140), 9), w(lbToKg(135), 8), 'weight'), 'weight', 'imperial'),
    ).toBe('+5 lb, +1 rep vs last time')
    expect(hintText(liveHint(t(null, 50), t(null, 45), 'time'), 'time', 'metric')).toBe(
      '+5 sec vs last time',
    )
    expect(hintText(liveHint(w(null, 13), w(null, 12), 'reps'), 'reps', 'metric')).toBe(
      '+1 rep vs last time',
    )
  })
  test('ahead on the estimate alone names the estimate, never a fake "+kg"', () => {
    expect(hintText(liveHint(w(62.5, 5), w(60, 6), 'weight'), 'weight', 'metric')).toBe(
      'est. 1RM +0.9 kg vs last time',
    )
  })
  test('close: "N aur = purane tu se aage"', () => {
    expect(hintText(liveHint(w(60, 8), w(60, 8), 'weight'), 'weight', 'metric')).toBe(
      '1 rep aur = purane tu se aage',
    )
    expect(hintText(liveHint(w(60, 7), w(60, 8), 'weight'), 'weight', 'metric')).toBe(
      '2 reps aur = purane tu se aage',
    )
    expect(hintText(liveHint(t(null, 43), t(null, 45), 'time'), 'time', 'metric')).toBe(
      '3 sec aur = purane tu se aage',
    )
  })
  test('just the ghost: no line', () => {
    expect(hintText({ kind: 'ghost' }, 'weight', 'metric')).toBeNull()
    expect(hintParts({ kind: 'ghost' }, 'weight', 'metric')).toBeNull()
  })
  test('the line splits into a bold part and a quiet part', () => {
    expect(hintParts(liveHint(w(60, 9), w(60, 8), 'weight'), 'weight', 'metric')).toEqual({
      main: { shown: '+1 rep', spoken: '+1 rep' },
      sub: 'vs last time',
    })
    expect(hintParts(liveHint(w(60, 8), w(60, 8), 'weight'), 'weight', 'metric')).toEqual({
      main: { shown: '1 rep aur', spoken: '1 rep aur' },
      sub: '= purane tu se aage',
    })
  })
  test('gain text alone, for the "Naya tu jeeta" moment', () => {
    const h = liveHint(w(62.5, 9), w(60, 8), 'weight')
    if (h.kind !== 'ahead') throw new Error('expected ahead')
    expect(gainText(h, 'weight', 'metric')).toEqual({
      shown: '+2.5 kg, +1 rep',
      spoken: '+2.5 kg, +1 rep',
    })
  })
  test('a dumbbell pair’s gain is per hand, shown and spoken, as on the PR overlay (pass 86)', () => {
    const h = liveHint(w(12, 9), w(10, 8), 'weight')
    if (h.kind !== 'ahead') throw new Error('expected ahead')
    expect(gainText(h, 'weight', 'metric', true)).toEqual({
      shown: '+2 kg/haath, +1 rep',
      spoken: '+2 kg per hand, +1 rep',
    })
    // Heavier for fewer reps: only the estimate is ahead, and it is per hand too.
    const est = liveHint(w(12, 6), w(10, 8), 'weight')
    if (est.kind !== 'ahead' || est.e1rm === null) throw new Error('expected an estimate')
    expect(gainText(est, 'weight', 'metric', true).shown).toMatch(/^est\. 1RM \+[\d.]+ kg\/haath$/)
    expect(gainText(est, 'weight', 'metric', true).spoken).toMatch(
      /^est\. 1RM \+[\d.]+ kg per hand$/,
    )
    expect(hintParts(h, 'weight', 'metric', true)?.main.spoken).toBe('+2 kg per hand, +1 rep')
  })
})

test('the nudge is exactly the smallest step that beats the ghost (property)', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 40 }).map((n) => n * 2.5),
      fc.integer({ min: 1, max: 15 }),
      fc.integer({ min: 0, max: 40 }).map((n) => n * 2.5),
      fc.integer({ min: 1, max: 15 }),
      fc.boolean(),
      (kg, reps, gkg, greps, noEstimate) => {
        const set = w(kg, reps)
        const ghost = w(gkg, greps)
        const hint = liveHint(set, ghost, 'weight', { noEstimate })
        const outcome = compareSet(set, ghost, 'weight', { noEstimate })
        // "Ahead" on the logger means "Naya tu jeeta" once logged, and only then.
        expect(hint.kind === 'ahead').toBe(outcome === 'beat')
        if (hint.kind === 'close') {
          expect(hint.more).toBeGreaterThanOrEqual(1)
          expect(hint.more).toBeLessThanOrEqual(NUDGE_MAX.reps)
          expect(compareSet(w(kg, reps + hint.more), ghost, 'weight', { noEstimate })).toBe('beat')
          if (hint.more > 1)
            expect(
              compareSet(w(kg, reps + hint.more - 1), ghost, 'weight', { noEstimate }),
            ).not.toBe('beat')
        }
      },
    ),
  )
})

test('the race never promises a record: it beats last time, and a record means beating every set (pass 77)', () => {
  // Last time 60x10, 60x8, 60x6: set 3 at 60x7 beats its ghost, but 60x10 is the record to beat.
  for (const load of ['weight', 'reps', 'time'] as const)
    for (const units of ['metric', 'imperial'] as const)
      for (const more of [1, 2, 3]) {
        const parts = hintParts({ kind: 'close', more } satisfies Hint, load, units)
        expect(JSON.stringify(parts)).not.toMatch(/record/i)
      }
})
