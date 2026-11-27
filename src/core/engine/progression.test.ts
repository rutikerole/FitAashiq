// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import type { Effort, Prescription } from '../types.ts'
import { exercise } from './candidates.ts'
import { loadStep, nextTarget, roundLoad, type ExerciseSession } from './progression.ts'

const rx = (range: [number, number]): Prescription => ({
  type: 'compound',
  sets: 3,
  range,
  rir: 2,
  restSec: 120,
})
const session = (
  kg: number | null,
  reps: number[],
  effort: Effort | null = null,
): ExerciseSession => ({
  at: 0,
  sets: reps.map((r) => ({ kg, reps: r, sec: null })),
  effort,
})
const squat = exercise('barbell-back-squat')
const curl = exercise('db-curl')
const pushup = exercise('push-up')
const plank = exercise('plank')

describe('nextTarget — double progression (RESEARCH §A.13.6)', () => {
  test('first time: calibrate, no weight guessed', () => {
    const t = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'beginner',
      units: 'metric',
      history: [],
      deload: false,
    })
    expect(t).toMatchObject({ rule: 'calibrate', kg: null, value: 8 })
  })

  test('beginner at the top of the range on every set → +5 kg lower-body barbell', () => {
    const t = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'beginner',
      units: 'metric',
      history: [session(60, [10, 10, 10])],
      deload: false,
    })
    expect(t).toMatchObject({ rule: 'add_load', kg: 65, value: 6 })
  })

  test('intermediate needs two sessions at the top at the same load', () => {
    const base = {
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'intermediate' as const,
      units: 'metric' as const,
      deload: false,
    }
    expect(nextTarget({ ...base, history: [session(100, [10, 10, 10])] }).rule).toBe('hold')
    expect(
      nextTarget({ ...base, history: [session(100, [10, 10, 10]), session(100, [10, 10, 10])] }),
    ).toMatchObject({ rule: 'add_load', kg: 105 })
    // An "easy" rating counts as proof on its own.
    expect(nextTarget({ ...base, history: [session(100, [10, 10, 10], 'easy')] }).rule).toBe(
      'add_load',
    )
  })

  test('a failed effort never earns a jump', () => {
    const t = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'beginner',
      units: 'metric',
      history: [session(60, [10, 10, 10], 'fail')],
      deload: false,
    })
    expect(t.rule).not.toBe('add_load')
  })

  test('in range → same weight, +1 rep on the weakest set', () => {
    const t = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'beginner',
      units: 'metric',
      history: [session(60, [8, 7, 7])],
      deload: false,
    })
    expect(t).toMatchObject({ rule: 'add_rep', kg: 60, value: 8 })
  })

  test('missing the bottom twice at the same load → −10%, rounded down to a real plate step', () => {
    const t = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'beginner',
      units: 'metric',
      history: [session(100, [5, 4, 4]), session(100, [5, 5, 4])],
      deload: false,
    })
    expect(t).toMatchObject({ rule: 'reduce_load', kg: 90 })
    const once = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'beginner',
      units: 'metric',
      history: [session(100, [5, 4, 4])],
      deload: false,
    })
    expect(once).toMatchObject({ rule: 'hold', kg: 100 })
  })

  test('light dumbbells: a >10% jump is bridged with extra reps first', () => {
    const t = nextTarget({
      exercise: curl,
      prescription: rx([8, 15]),
      experience: 'beginner',
      units: 'metric',
      history: [session(10, [15, 15, 15])],
      deload: false,
    })
    expect(t).toMatchObject({ rule: 'rep_ceiling', kg: 10, value: 17 })
    const after = nextTarget({
      exercise: curl,
      prescription: rx([8, 15]),
      experience: 'beginner',
      units: 'metric',
      history: [session(10, [17, 17, 17])],
      deload: false,
    })
    expect(after).toMatchObject({ rule: 'add_load', kg: 12.5 })
  })

  test('bodyweight: top of range → graduate to the harder variation', () => {
    const t = nextTarget({
      exercise: pushup,
      prescription: rx([8, 20]),
      experience: 'beginner',
      units: 'metric',
      history: [session(null, [20, 20, 20])],
      deload: false,
    })
    expect(t).toMatchObject({ rule: 'harder_variation', switchTo: 'archer-push-up' })
  })

  test('bodyweight with no harder rung climbs to the cap, then never drops below what was done', () => {
    const doorframe = exercise('doorframe-row')
    const base = {
      exercise: doorframe,
      prescription: rx([10, 20]),
      experience: 'beginner' as const,
      units: 'metric' as const,
      deload: false,
      canUse: () => false,
    }
    expect(nextTarget({ ...base, history: [session(null, [20, 20, 20])] })).toMatchObject({
      rule: 'rep_ceiling',
      value: 23,
    })
    expect(nextTarget({ ...base, history: [session(null, [45, 44, 44])] })).toMatchObject({
      rule: 'rep_ceiling',
      value: 44,
      params: { cap: 40 },
    })
  })

  test('targets are clamped to logger/backup limits; "fail" at the top holds, never drops', () => {
    const big = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'beginner',
      units: 'metric',
      history: [session(1000, [30, 30, 30], 'easy')],
      deload: false,
    })
    expect(big.kg).toBeLessThanOrEqual(1000)
    const hold = nextTarget({
      exercise: squat,
      prescription: rx([8, 12]),
      experience: 'beginner',
      units: 'metric',
      history: [session(60, [15, 15, 15], 'fail')],
      deload: false,
    })
    expect(hold).toMatchObject({ rule: 'hold', value: 15, params: { why: 'fail' } })
  })

  test('timed holds add 5 seconds', () => {
    const hist: ExerciseSession = {
      at: 0,
      sets: [
        { kg: null, reps: null, sec: 30 },
        { kg: null, reps: null, sec: 25 },
      ],
      effort: null,
    }
    const t = nextTarget({
      exercise: plank,
      prescription: rx([20, 60]),
      experience: 'beginner',
      units: 'metric',
      history: [hist],
      deload: false,
    })
    expect(t).toMatchObject({ rule: 'add_time', value: 30 })
  })

  test('deload: 90% load, bottom of the range', () => {
    const t = nextTarget({
      exercise: squat,
      prescription: rx([6, 10]),
      experience: 'advanced',
      units: 'metric',
      history: [session(100, [8, 8, 8])],
      deload: true,
    })
    expect(t).toMatchObject({ rule: 'deload', kg: 90, value: 6 })
  })

  test('imperial users progress in 10 lb / 5 lb steps', () => {
    expect(loadStep(squat, 'imperial')).toBeCloseTo(4.5359, 3)
    expect(loadStep(exercise('barbell-bench-press'), 'imperial')).toBeCloseTo(2.268, 3)
  })

  test('property: targets are always finite, non-negative, and loads land on the unit grid', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 5, max: 300, noNaN: true }),
        fc.array(fc.integer({ min: 0, max: 30 }), { minLength: 1, maxLength: 5 }),
        fc.constantFrom('metric' as const, 'imperial' as const),
        fc.constantFrom('beginner' as const, 'intermediate' as const, 'advanced' as const),
        (kg, reps, units, experience) => {
          const t = nextTarget({
            exercise: squat,
            prescription: rx([6, 10]),
            experience,
            units,
            history: [session(kg, reps)],
            deload: false,
          })
          expect(Number.isFinite(t.value) && t.value >= 0).toBe(true)
          if (t.kg !== null && (t.rule === 'add_load' || t.rule === 'reduce_load')) {
            const step = units === 'metric' ? 5 : 10
            const shown = units === 'metric' ? t.kg : t.kg / 0.45359237
            expect(Math.abs(shown / step - Math.round(shown / step))).toBeLessThan(1e-6)
          }
        },
      ),
    )
  })

  test('roundLoad respects direction', () => {
    expect(roundLoad(61, 2.5, 'metric', 'up')).toBe(62.5)
    expect(roundLoad(61, 2.5, 'metric', 'down')).toBe(60)
    expect(roundLoad(61.3, 2.5, 'metric', 'nearest')).toBe(62.5)
  })
})
