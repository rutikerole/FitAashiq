// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { LEVELS } from '../engine/rishta.ts'
import type { Lifetime } from '../stats/digest.ts'
import { bigNumber } from '../stats/format.ts'
import { KG_PER_LB } from '../units.ts'
import { SHAADI_LEVEL, anniversaryOf, shaadiFacts, shaadiReason } from './shaadi.ts'

const life = (over: Partial<Lifetime> = {}): Lifetime => ({
  workouts: 414,
  kg: 5_723_456,
  reps: 98_000,
  ms: 0,
  ...over,
})

describe('the first anniversary', () => {
  test('is the same local day a year later', () => {
    const first = new Date(2025, 11, 3, 18, 40).getTime()
    expect(anniversaryOf(first)).toBe(new Date(2026, 11, 3).getTime())
  })

  test('a first date on 29 February has its anniversary on 1 March', () => {
    const leap = new Date(2028, 1, 29, 7).getTime()
    expect(anniversaryOf(leap)).toBe(new Date(2029, 2, 1).getTime())
  })
})

describe('when the shaadi card is offered', () => {
  const first = new Date(2025, 11, 3, 18, 40).getTime()
  const dayBefore = new Date(2026, 11, 2, 23, 59).getTime()
  const theDay = new Date(2026, 11, 3, 0, 0).getTime()

  test('Saat Janam is the last Rishta level', () => {
    expect(SHAADI_LEVEL).toBe(LEVELS.length)
    expect(LEVELS[SHAADI_LEVEL - 1]?.name).toBe('Saat Janam')
  })

  test('at Saat Janam, whatever the date', () => {
    expect(shaadiReason(SHAADI_LEVEL, null, 0)).toBe('saat_janam')
    expect(shaadiReason(7, first, dayBefore)).toBe('saat_janam')
  })

  test('below it, from the first anniversary of the first date on', () => {
    expect(shaadiReason(4, first, dayBefore)).toBeNull()
    expect(shaadiReason(4, first, theDay)).toBe('anniversary')
    expect(shaadiReason(2, first, theDay + 400 * 86_400_000)).toBe('anniversary')
  })

  test('never without a first date', () => {
    expect(shaadiReason(6, null, theDay)).toBeNull()
  })
})

describe("the card's numbers are the Lifetime card's", () => {
  test('metric: dates and the lifetime kg, written by the same bigNumber', () => {
    const l = life()
    expect(shaadiFacts(l, 'metric')).toEqual({
      dates: '414',
      datesWord: 'dates',
      baraat: `${bigNumber(l.kg)} kg`,
    })
    expect(shaadiFacts(l, 'metric').baraat).toBe('57.2 lakh kg')
  })

  test('imperial: pounds, in the western style the Lifetime card uses', () => {
    const l = life()
    expect(shaadiFacts(l, 'imperial').baraat).toBe(`${bigNumber(l.kg / KG_PER_LB, 'western')} lb`)
    expect(shaadiFacts(l, 'imperial').baraat).toBe('12.6M lb')
  })

  test('bodyweight training lifts no kg: the baraat is counted in reps', () => {
    expect(shaadiFacts(life({ kg: 0, reps: 63_778 }), 'metric').baraat).toBe('63,778 reps')
    expect(shaadiFacts(life({ kg: 0, reps: 140_500 }), 'metric').baraat).toBe('1.4 lakh reps')
    expect(shaadiFacts(life({ kg: 0, reps: 140_500 }), 'imperial').baraat).toBe('140.5K reps')
  })

  test('one date is a date', () => {
    expect(shaadiFacts(life({ workouts: 1 }), 'metric')).toMatchObject({
      dates: '1',
      datesWord: 'date',
    })
  })
})
