// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { platesPerSide, warmups } from './plates.ts'

describe('plates', () => {
  test('metric and imperial loading', () => {
    expect(platesPerSide(100, 'metric')).toEqual([25, 15])
    expect(platesPerSide(62.5, 'metric')).toEqual([20, 1.25])
    expect(platesPerSide(20, 'metric')).toEqual([])
    expect(platesPerSide(15, 'metric')).toBeNull()
    expect(platesPerSide(225 * 0.45359237, 'imperial')).toEqual([45, 45])
  })
  test('warm-up ramps stay below the work weight and above the bar', () => {
    const w = warmups(100, 'heavy', 'metric', true, 2.5)
    expect(w.map((x) => x.kg)).toEqual([50, 70, 85])
    expect(warmups(30, 'heavy', 'metric', true, 2.5).every((x) => x.kg >= 20 && x.kg < 30)).toBe(
      true,
    )
    expect(warmups(20, 'isolation', 'metric', false, 2.5)).toEqual([])
  })
})
