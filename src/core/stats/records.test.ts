// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { toDisplayWeight } from '../units.ts'
import { digest } from './digest.ts'
import { liftRecord, liftSeries, percentGain, type LiftSet } from './records.ts'

const session = (sessionId: string, at: number, sets: LiftSet[]) => ({ sessionId, at, sets })

describe('zero-value sessions never become the baseline', () => {
  test('a 0-rep first session of a bodyweight lift is left out, so the gain shows', () => {
    const series = liftSeries(
      [
        session('a', 1, [{ kg: null, reps: 0, sec: null }]),
        session('b', 2, [{ kg: null, reps: 5, sec: null }]),
        session('c', 3, [{ kg: null, reps: 8, sec: null }]),
      ],
      'reps',
    )
    expect(series.points.map((p) => p.sessionId)).toEqual(['b', 'c'])
    const r = liftRecord('pullup', series)
    expect(r).toMatchObject({ first: 5, best: 8, gain: 60, sessions: 2 })
  })

  test('a 0-second first hold is left out the same way', () => {
    const series = liftSeries(
      [
        session('a', 1, [{ kg: null, reps: null, sec: 0 }]),
        session('b', 2, [{ kg: null, reps: null, sec: 30 }]),
        session('c', 3, [{ kg: null, reps: null, sec: 45 }]),
      ],
      'time',
    )
    expect(liftRecord('plank', series)).toMatchObject({ first: 30, best: 45, gain: 50 })
  })

  test('only zero sessions: nothing to plot, so no record card', () => {
    const series = liftSeries([session('a', 1, [{ kg: null, reps: 0, sec: null }])], 'reps')
    expect(series.points).toEqual([])
    expect(liftRecord('pullup', series)).toBeNull()
  })
})

describe('a set edited to 0 kg lifted nothing', () => {
  const base = Array.from({ length: 10 }, (_, i) =>
    session(`s${String(i)}`, 10 + i, [{ kg: 60 + i * 2.5, reps: 5, sec: null }]),
  )

  test('a 0-kg session does not flip the whole lift to heaviest weight', () => {
    const series = liftSeries([session('z', 1, [{ kg: 0, reps: 5, sec: null }]), ...base], 'weight')
    expect(series.metric).toBe('e1rm')
    expect(series.points.map((p) => p.sessionId)).not.toContain('z')
    expect(series).toEqual(liftSeries(base, 'weight'))
  })

  test('a 0-kg set beside real ones is ignored too', () => {
    const series = liftSeries(
      [
        session('a', 1, [
          { kg: 0, reps: 12, sec: null },
          { kg: 60, reps: 5, sec: null },
        ]),
        session('b', 2, [{ kg: 65, reps: 5, sec: null }]),
      ],
      'weight',
    )
    expect(series.metric).toBe('e1rm')
    expect(series.points[0]?.from).toMatchObject({ kg: 60, reps: 5 })
  })

  test('also for the heaviest-weight measure (under-18s)', () => {
    const series = liftSeries(
      [session('z', 1, [{ kg: 0, reps: 5, sec: null }]), ...base],
      'weight',
      { noEstimate: true },
    )
    expect(series.metric).toBe('kg')
    expect(series.points[0]?.y).toBe(60)
    expect(liftRecord('x', series)?.first).toBe(60)
  })
})

describe('"% stronger" is one number in either unit', () => {
  test('60 → 67.5 kg reads +13% whether shown in kg or lb', () => {
    const series = liftSeries(
      [
        session('a', 1, [{ kg: 60, reps: 1, sec: null }]),
        session('b', 2, [{ kg: 67.5, reps: 1, sec: null }]),
      ],
      'weight',
    )
    // Rounding to display lb first would say 12% (132.3 → 148.8 lb).
    expect(percentGain(toDisplayWeight(60, 'imperial'), toDisplayWeight(67.5, 'imperial'))).toBe(12)
    expect(liftRecord('bench', series)?.gain).toBe(13)
  })
})

describe('the set behind a record does not depend on read order', () => {
  test('90 × 10 and 100 × 6 (both a 120 kg e1RM): the heavier set names it', () => {
    const a: LiftSet = { kg: 90, reps: 10, sec: null, id: 'a', doneAt: 1 }
    const b: LiftSet = { kg: 100, reps: 6, sec: null, id: 'b', doneAt: 2 }
    for (const sets of [
      [a, b],
      [b, a],
    ]) {
      const series = liftSeries([session('s', 1, sets)], 'weight')
      expect(series.points[0]?.from).toBe(b)
    }
  })

  test('the same weight and reps: the earlier set, then the lower id', () => {
    const early: LiftSet = { kg: 80, reps: 5, sec: null, id: 'z', doneAt: 1 }
    const late: LiftSet = { kg: 80, reps: 5, sec: null, id: 'a', doneAt: 2 }
    expect(liftSeries([session('s', 1, [late, early])], 'weight').points[0]?.from).toBe(early)
    const x: LiftSet = { kg: 80, reps: 5, sec: null, id: 'x', doneAt: 1 }
    const y: LiftSet = { kg: 80, reps: 5, sec: null, id: 'y', doneAt: 1 }
    expect(liftSeries([session('s', 1, [y, x])], 'weight').points[0]?.from).toBe(x)
  })

  test('property: any order of a session’s sets gives the same record set', () => {
    const setArb = fc.record({
      kg: fc.constantFrom(0, 40, 50, 60, 75, 90, 100),
      reps: fc.constantFrom(0, 1, 3, 5, 6, 8, 10, 12),
      doneAt: fc.integer({ min: 0, max: 5 }),
    })
    fc.assert(
      fc.property(
        fc.uniqueArray(setArb, { minLength: 1, maxLength: 8, selector: (s) => JSON.stringify(s) }),
        fc.constantFrom('weight' as const, 'reps' as const),
        (raw, load) => {
          const sets: LiftSet[] = raw.map((s, i) => ({ ...s, sec: null, id: `id${String(i)}` }))
          const once = liftSeries([session('s', 1, sets)], load).points[0]?.from
          const reversed = liftSeries([session('s', 1, [...sets].reverse())], load).points[0]?.from
          expect(reversed).toBe(once)
        },
      ),
      { numRuns: 300 },
    )
  })

  test('digest keeps each set’s id and time, so the wall can break a tie the same way', () => {
    const d = digest(
      [{ id: 's', startedAt: 1, endedAt: 2 }],
      [
        {
          sessionId: 's',
          exerciseId: 'bench',
          kind: 'work',
          kg: 90,
          reps: 10,
          sec: null,
          id: 'x1',
          doneAt: 5,
        },
      ],
    )
    expect(d.lifts.get('bench')?.[0]?.sets[0]).toMatchObject({ id: 'x1', doneAt: 5 })
  })
})
