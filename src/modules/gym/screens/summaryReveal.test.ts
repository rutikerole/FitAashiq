// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { T, regionOrder, revealPlan } from './summaryReveal.ts'

describe('revealPlan', () => {
  test('stages the credits in order: title, stats, fun line, map, stamps, love line, buttons', () => {
    const p = revealPlan(['chest_mid', 'quads', 'abs'], 2)
    expect(p.kicker).toBeLessThan(p.title)
    expect(p.title).toBeLessThan(p.stats[0] ?? 0)
    expect(p.stats).toEqual([T.stats, T.stats + T.statStagger, T.stats + 2 * T.statStagger])
    expect(p.equivalent).toBeLessThan(p.map)
    expect(p.regions).toEqual({ chest_mid: 1550, quads: 1700, abs: 1850 })
    expect(p.stamps).toEqual([2150, 2350])
    expect(p.impact).toBe(2150 + T.stampImpact)
    expect(p.love).toBe(2350 + T.afterStamps)
    expect(p.cta).toBe(p.love + T.cta)
    expect(p.end).toBe(p.cta + T.settle)
  })

  test('fits in about 3–4 seconds even for a long full-body session with many records', () => {
    const many = revealPlan(
      [
        'chest_mid',
        'chest_upper',
        'chest_lower',
        'delt_front',
        'triceps_short',
        'quads',
        'glute_max',
        'adductors',
        'lower_back',
        'lats',
        'upper_back',
        'biceps',
        'abs',
        'obliques',
        'calves',
      ],
      9,
    )
    expect(Math.max(...Object.values(many.regions))).toBe(T.regions + T.regionSpan)
    expect(many.end).toBeLessThanOrEqual(4000)
    // Records past the third land together with it.
    expect(new Set(many.stamps.slice(2))).toEqual(new Set([many.stamps[2]]))
  })

  test('no records: no stamps, no buzz, and the love line comes straight after the map', () => {
    const p = revealPlan(['quads'], 0)
    expect(p.regions).toEqual({ quads: T.regions })
    expect(p.stamps).toEqual([])
    expect(p.impact).toBeNull()
    expect(p.love).toBe(T.regions + T.afterMap)
    expect(p.end).toBeLessThan(3500)
  })

  test('never ends before the map glow has faded in (no jump when the reveal props go)', () => {
    for (const [order, prs] of [
      [['quads'], 0],
      [[], 0],
      [['quads', 'glute_max'], 1],
    ] as const) {
      const p = revealPlan(order, prs)
      expect(p.end).toBeGreaterThanOrEqual((order.length > 0 ? T.regions : T.map) + T.glowFade)
    }
  })

  test('nothing trained: an empty map still leads to the love line', () => {
    const p = revealPlan([], 1)
    expect(p.regions).toEqual({})
    expect(p.stamps).toEqual([T.map + T.afterMap])
  })
})

describe('regionOrder', () => {
  test('orders regions by when the session first worked them, hottest first on a tie', () => {
    const heat = { quads: 1, glute_max: 0.5, adductors: 0.5, lower_back: 0.2, chest_mid: 0.8 }
    const order = regionOrder(
      [
        { exerciseId: 'barbell-bench-press', doneAt: 300 },
        { exerciseId: 'barbell-back-squat', doneAt: 100 },
        { exerciseId: 'barbell-back-squat', doneAt: 200 },
      ],
      heat,
    )
    // Squat first (quads hottest, then the 0.5s, then lower back), then the bench's chest.
    expect(order.slice(0, 4)).toEqual(['quads', 'glute_max', 'adductors', 'lower_back'])
    expect(order[4]).toBe('chest_mid')
  })

  test('leaves out regions with no heat and exercises the app no longer knows', () => {
    expect(
      regionOrder(
        [
          { exerciseId: 'gone-exercise', doneAt: 1 },
          { exerciseId: 'plank', doneAt: 2 },
        ],
        { abs: 0.5 },
      ),
    ).toEqual(['abs'])
  })
})
