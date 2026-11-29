// @vitest-environment node
import { describe, expect, test } from 'vitest'
import fc from 'fast-check'
import {
  weightFromInput,
  cmToFeetInches,
  feetInchesToCm,
  formatHeight,
  formatWeight,
  fromDisplayWeight,
  toDisplayWeight,
} from './units.ts'

describe('units', () => {
  test('formats weights in both systems', () => {
    expect(formatWeight(100, 'metric')).toBe('100 kg')
    expect(formatWeight(102.5, 'metric')).toBe('102.5 kg')
    expect(formatWeight(lbOf(225), 'imperial')).toBe('225 lb')
  })

  test('display round-trip stays within 0.05 of the display unit', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 500, noNaN: true }),
        fc.constantFrom('metric' as const, 'imperial' as const),
        (kg, units) => {
          const shown = toDisplayWeight(kg, units)
          const back = toDisplayWeight(fromDisplayWeight(shown, units), units)
          expect(Math.abs(back - shown)).toBeLessThan(0.051)
        },
      ),
    )
  })

  test('height conversions', () => {
    expect(cmToFeetInches(180)).toEqual({ ft: 5, inch: 11 })
    expect(Math.round(feetInchesToCm(5, 11))).toBe(180)
    expect(formatHeight(180, 'imperial')).toBe('5′11″')
    expect(formatHeight(172.4, 'metric')).toBe('172 cm')
  })
})

function lbOf(lb: number) {
  return lb * 0.45359237
}

test('a weight confirmed unchanged on the keypad keeps its exact kg', () => {
  expect(weightFromInput(132.3, 60, 'imperial')).toBe(60) // shown as 132.3 lb
  expect(weightFromInput(61.3, 61.25, 'metric')).toBe(61.25) // shown as 61.3
  expect(weightFromInput(135, 60, 'imperial')).toBeCloseTo(61.235, 3) // a real change
  expect(weightFromInput(20, null, 'metric')).toBe(20)
})
